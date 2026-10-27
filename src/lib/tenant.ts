/**
 * O contexto de organização. Único caminho do código para descobrir o tenant.
 *
 * Regra inviolável nº 4 da especificação: `organizacaoId` vem SEMPRE da sessão
 * no servidor. Nunca do corpo da requisição, nunca de query string, nunca de
 * campo escondido no formulário. Se algum dia aparecer uma segunda função que
 * descobre organização, o isolamento acabou.
 *
 * A associação é revalidada a cada requisição contra a tabela `member`. Não
 * basta confiar em `session.activeOrganizationId`: o usuário pode ter sido
 * removido da organização depois que a sessão foi criada.
 */
import { cache } from 'react'
import { and, asc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { semEscopo } from '@/db/escopo'
import { member, organization, perfilOrganizacao } from '@/db/schema'
import { auth } from './auth'
import { naoAutenticado, semOrganizacao, semPermissao } from './erros'
import { ehPapelValido, fraseDaAcao, podeExecutar, type Acao, type Papel } from './papeis'
import { TIMEZONE_PADRAO } from './dates'
import { ajustesDaLinha, type AjustesDeTela } from './ajustes'

export interface ContextoOrg {
  organizacaoId: string
  usuarioId: string
  papel: Papel
  nomeOrganizacao: string
  /** Nome curto da barra lateral e do seletor. null = usa o nome da organização. */
  nomeFantasia: string | null
  /** Fuso da organização. Toda exibição de data passa por ele. */
  timezone: string
  nomeUsuario: string
  emailUsuario: string
  /**
   * Quais telas e campos esta organização vê.
   *
   * Vem daqui e não de um provedor próprio por uma razão de desempenho que
   * importa: `getContextoOrg` já é chamado em toda requisição, já é
   * deduplicado por `cache()` e já faz o join com `perfil_organizacao`. Ler os
   * ajustes aqui custa ZERO ida extra ao banco; um segundo caminho custaria uma
   * por tela e abriria a segunda fonte de verdade sobre o tenant que a regra 4
   * da especificação existe para impedir.
   */
  ajustes: AjustesDeTela
  /** null = as perguntas iniciais ainda não foram respondidas nem puladas. */
  onboardingEm: Date | null
}

/**
 * `cache()` do React deduplica a chamada dentro de uma mesma requisição: o
 * layout, a página e três services pedem o contexto e o banco é consultado uma
 * vez só.
 */
export const getContextoOrg = cache(async (): Promise<ContextoOrg> => {
  const sessao = await auth.api.getSession({ headers: await headers() })
  if (!sessao?.user) throw naoAutenticado()

  const usuarioId = sessao.user.id
  const organizacaoAtiva = sessao.session.activeOrganizationId ?? null

  const vinculo = await semEscopo(async (banco) => {
    const consulta = banco
      .select({
        organizacaoId: member.organizationId,
        papel: member.role,
        nomeOrganizacao: organization.name,
        timezone: perfilOrganizacao.timezone,
        nomeFantasia: perfilOrganizacao.nomeFantasia,
        usarOrcamento: perfilOrganizacao.usarOrcamento,
        mostrarContasAPagar: perfilOrganizacao.mostrarContasAPagar,
        mostrarDivulgacao: perfilOrganizacao.mostrarDivulgacao,
        mostrarVendasExternas: perfilOrganizacao.mostrarVendasExternas,
        mostrarPontoDeEquilibrio: perfilOrganizacao.mostrarPontoDeEquilibrio,
        mostrarComparativo: perfilOrganizacao.mostrarComparativo,
        mostrarMensal: perfilOrganizacao.mostrarMensal,
        mostrarPessoaNoCusto: perfilOrganizacao.mostrarPessoaNoCusto,
        onboardingEm: perfilOrganizacao.onboardingEm,
      })
      .from(member)
      .innerJoin(organization, eq(organization.id, member.organizationId))
      .leftJoin(perfilOrganizacao, eq(perfilOrganizacao.organizacaoId, member.organizationId))
      .$dynamic()

    // Com organização ativa, valida que o vínculo ainda existe. Sem ela, cai na
    // primeira organização do usuário — o caso de quem acabou de aceitar convite.
    const filtro = organizacaoAtiva
      ? and(eq(member.userId, usuarioId), eq(member.organizationId, organizacaoAtiva))
      : eq(member.userId, usuarioId)

    return consulta.where(filtro).orderBy(asc(member.createdAt)).limit(1)
  })

  const encontrado = vinculo[0]
  if (!encontrado) throw semOrganizacao()

  return {
    organizacaoId: encontrado.organizacaoId,
    usuarioId,
    papel: ehPapelValido(encontrado.papel) ? encontrado.papel : 'member',
    nomeOrganizacao: encontrado.nomeOrganizacao,
    nomeFantasia: encontrado.nomeFantasia ?? null,
    timezone: encontrado.timezone ?? TIMEZONE_PADRAO,
    nomeUsuario: sessao.user.name,
    emailUsuario: sessao.user.email,
    // `leftJoin`: organização sem linha de perfil ainda (o instante entre criar
    // e `prepararOrganizacao`) cai no padrão, que é ver tudo.
    ajustes: ajustesDaLinha(encontrado),
    onboardingEm: encontrado.onboardingEm ?? null,
  }
})

/**
 * Contexto sem explodir — para o layout decidir entre redirecionar para o login
 * e para a criação de organização.
 */
export async function getContextoOpcional(): Promise<ContextoOrg | null> {
  try {
    return await getContextoOrg()
  } catch {
    return null
  }
}

/**
 * Verificação de papel. Chamada no início de todo service que escreve.
 * Só existe aqui: nenhum componente decide permissão.
 */
export function exigirPapel(contexto: ContextoOrg, acao: Acao): void {
  if (!podeExecutar(contexto.papel, acao)) {
    throw semPermissao(fraseDaAcao(acao))
  }
}

/** Atalho para service que só precisa do contexto já autorizado. */
export async function contextoComPermissao(acao: Acao): Promise<ContextoOrg> {
  const contexto = await getContextoOrg()
  exigirPapel(contexto, acao)
  return contexto
}
