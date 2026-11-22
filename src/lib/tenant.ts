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
import { comOrg, semEscopo } from '@/db/escopo'
import { member, membroRestrito, organization, perfilOrganizacao } from '@/db/schema'
import { auth } from './auth'
import { naoAutenticado, semOrganizacao, semPermissao } from './erros'
import { ehPapelValido, fraseDaAcao, podeExecutar, type Acao, type Papel } from './papeis'
import { TIMEZONE_PADRAO } from './dates'
import { ajustesDaLinha, type AjustesDeTela } from './ajustes'

export interface ContextoOrg {
  organizacaoId: string
  usuarioId: string
  papel: Papel
  /**
   * O dono limitou esta pessoa a eventos escolhidos (src/db/sql/acesso.sql)? O
   * banco já recorta o que ela vê; isto serve para a TELA não oferecer o que
   * o banco vai recusar — criar evento, cadastros, Mensal.
   */
  restrito: boolean
  nomeOrganizacao: string
  /** Nome curto da barra lateral e do seletor. null = usa o nome da organização. */
  nomeFantasia: string | null
  /** Logo da produtora (lib/armazenamento.ts). null = o quadrado com as iniciais. */
  logoUrl: string | null
  /** Fuso da organização. Toda exibição de data passa por ele. */
  timezone: string
  nomeUsuario: string
  emailUsuario: string
  /** Versão dos termos que a pessoa aceitou por último (lib/termos.ts). null = nunca. */
  termosVersaoAceita: string | null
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

  /*
   * PASSO 1 — o vínculo, sem escopo.
   *
   * `member` e `organization` são tabelas do Better Auth e estão fora do RLS de
   * propósito: elas são lidas no login, antes de existir organização ativa. É
   * exatamente por isso que esta consulta pode rodar em `semEscopo`.
   */
  const vinculo = await semEscopo(async (banco) => {
    const consulta = banco
      .select({
        organizacaoId: member.organizationId,
        papel: member.role,
        nomeOrganizacao: organization.name,
      })
      .from(member)
      .innerJoin(organization, eq(organization.id, member.organizationId))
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

  /*
   * PASSO 2 — o perfil, DENTRO do escopo da organização. E este passo separado
   * não é elegância: é a correção de um bug que ficou invisível por meses.
   *
   * `perfil_organizacao` tem coluna `organizacao_id`, então `rls.sql` varre e
   * protege a tabela como qualquer outra. Antes, o perfil entrava por
   * `leftJoin` na consulta acima, em `semEscopo` — sem `app.organizacao_id`
   * setado, a policy negava e o join devolvia NULL em TODAS as colunas do
   * perfil, calado.
   *
   * O que isso produzia: `contexto.timezone` caía sempre no `TIMEZONE_PADRAO` e
   * `nomeFantasia` era sempre null. A organização escolhia o fuso em
   * Configurações, a gravação funcionava, a própria tela de Configurações
   * mostrava o valor de volta (porque ELA lê por `comOrg`) — e todo o resto do
   * sistema continuava calculando dia civil em São Paulo. Para uma produtora em
   * Manaus, a virada do dia e portanto o mês inteiro saíam deslocados. É o
   * cenário que a seção 6 do CLAUDE.md descreve: "um fuso digitado errado
   * desloca o mês inteiro sem ninguém perceber".
   *
   * Ninguém percebeu porque o único ambiente de teste é São Paulo, onde o valor
   * certo e o valor padrão são o mesmo. Os ajustes de tela foram o que revelou:
   * ali o padrão (`true`, ver tudo) também mascarava a falha, mas o
   * `onboardingEm` não — ele vinha null, o questionário reaparecia a cada
   * acesso, e isso se vê.
   *
   * Custa uma segunda ida ao banco, dentro do orçamento de 1–2 por requisição
   * que a seção 7 do CLAUDE.md documenta, e `cache()` a deduplica.
   */
  const organizacaoId = encontrado.organizacaoId
  const ehDono = encontrado.papel === 'owner'
  const { perfil, restrito } = await comOrg(organizacaoId, async (tx) => {
    const linhas = await tx
      .select({
        timezone: perfilOrganizacao.timezone,
        nomeFantasia: perfilOrganizacao.nomeFantasia,
        logoUrl: perfilOrganizacao.logoUrl,
        usarOrcamento: perfilOrganizacao.usarOrcamento,
        mostrarContasAPagar: perfilOrganizacao.mostrarContasAPagar,
        mostrarDivulgacao: perfilOrganizacao.mostrarDivulgacao,
        mostrarVendasExternas: perfilOrganizacao.mostrarVendasExternas,
        mostrarPontoDeEquilibrio: perfilOrganizacao.mostrarPontoDeEquilibrio,
        mostrarComparativo: perfilOrganizacao.mostrarComparativo,
        mostrarMensal: perfilOrganizacao.mostrarMensal,
        mostrarEstoque: perfilOrganizacao.mostrarEstoque,
        mostrarPessoaNoCusto: perfilOrganizacao.mostrarPessoaNoCusto,
        onboardingEm: perfilOrganizacao.onboardingEm,
      })
      .from(perfilOrganizacao)
      .where(eq(perfilOrganizacao.organizacaoId, organizacaoId))
      .limit(1)
    // Mesma transação, mesma ida ao banco. O dono nunca é restrito — a função
    // do banco ignora a linha dele também.
    const restricao = ehDono
      ? []
      : await tx
          .select({ id: membroRestrito.id })
          .from(membroRestrito)
          .where(
            and(
              eq(membroRestrito.organizacaoId, organizacaoId),
              eq(membroRestrito.usuarioId, usuarioId),
            ),
          )
          .limit(1)
    return { perfil: linhas[0] ?? null, restrito: restricao.length > 0 }
  })

  const ajustes = ajustesDaLinha(perfil)

  return {
    organizacaoId,
    usuarioId,
    papel: ehPapelValido(encontrado.papel) ? encontrado.papel : 'member',
    restrito,
    nomeOrganizacao: encontrado.nomeOrganizacao,
    nomeFantasia: perfil?.nomeFantasia ?? null,
    logoUrl: perfil?.logoUrl ?? null,
    timezone: perfil?.timezone ?? TIMEZONE_PADRAO,
    nomeUsuario: sessao.user.name,
    emailUsuario: sessao.user.email,
    termosVersaoAceita: sessao.user.termosVersao ?? null,
    // Organização sem linha de perfil ainda — o instante entre criar e
    // `prepararOrganizacao` — cai no padrão, que é ver tudo.
    // O Mensal é custo fixo da produtora inteira, que o membro restrito não vê
    // (o banco devolve zero linha). Esconder a tela evita uma página vazia que
    // pareceria "não há custos fixos".
    ajustes: restrito ? { ...ajustes, mostrarMensal: false } : ajustes,
    onboardingEm: perfil?.onboardingEm ?? null,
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
  if (!podeExecutar(contexto, acao)) {
    throw semPermissao(fraseDaAcao(acao))
  }
}

/** Atalho para service que só precisa do contexto já autorizado. */
export async function contextoComPermissao(acao: Acao): Promise<ContextoOrg> {
  const contexto = await getContextoOrg()
  exigirPapel(contexto, acao)
  return contexto
}
