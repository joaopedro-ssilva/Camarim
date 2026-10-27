import { comOrg, semEscopo } from '@/db/escopo'
import { TIMEZONE_PADRAO } from '@/lib/dates'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import { naoEncontrado } from '@/lib/erros'
import * as repositorio from '../repository/organizacao.repo'
import {
  ajustesDaLinha,
  atualizarAjustes,
  atualizarDadosDaOrganizacao,
  type AjustesDeTela,
  type EntradaAtualizarAjustes,
  type EntradaAtualizarDadosDaOrganizacao,
} from '../schema'
import type { EquipeVisivel } from '../types'

/**
 * Cadastros padrão da seção 9 da especificação.
 *
 * Estão aqui e não num arquivo de seed porque valem para toda organização nova,
 * não só para o ambiente de desenvolvimento. Organização que nasce vazia obriga
 * o usuário a cadastrar oito categorias antes de lançar o primeiro custo — e
 * ele vai desistir antes.
 */
export const CATEGORIAS_DE_CUSTO = [
  'Atração',
  'Equipe',
  'Estrutura',
  'Segurança',
  'Bebida',
  'Marketing',
  'Locação',
  'Taxas',
] as const

export const CATEGORIAS_DE_RECEITA = [
  'Bilheteria',
  'Bar',
  'Camarote',
  'Aniversário',
  'Patrocínio',
] as const

export const CANAIS_PADRAO = ['Instagram', 'Stories', 'TikTok', 'WhatsApp'] as const

export async function obterPerfil(): Promise<{
  nomeFantasia: string | null
  timezone: string
  criadoEm: Date | null
  ajustes: AjustesDeTela
  onboardingEm: Date | null
}> {
  const contexto = await getContextoOrg()
  const perfil = await comOrg(contexto.organizacaoId, (tx) =>
    repositorio.obterPerfil(contexto.organizacaoId, tx),
  )
  return {
    nomeFantasia: perfil?.nomeFantasia ?? null,
    timezone: perfil?.timezone ?? TIMEZONE_PADRAO,
    criadoEm: perfil?.criadoEm ?? null,
    ajustes: ajustesDaLinha(perfil),
    onboardingEm: perfil?.onboardingEm ?? null,
  }
}

/**
 * Grava os ajustes de tela.
 *
 * Exige `gerenciar_cadastros` e nao `editar_dados`: esconder uma aba muda o que
 * a EQUIPE INTEIRA ve, e isso nao e edicao de dado, e configuracao da conta.
 *
 * `marcarOnboarding` entra na MESMA transacao: as perguntas iniciais gravam
 * ajuste e carimbam a data juntas, senao um erro no meio deixaria a organizacao
 * com os ajustes escolhidos e o convite para responder de novo na tela.
 */
export async function salvarAjustes(
  entradaBruta: EntradaAtualizarAjustes,
  opcoes: { encerrarOnboarding?: boolean } = {},
): Promise<AjustesDeTela> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const ajustes = atualizarAjustes.parse(entradaBruta)
  await comOrg(contexto.organizacaoId, async (tx) => {
    await repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO)
    await repositorio.atualizarAjustes(contexto.organizacaoId, tx, ajustes)
    if (opcoes.encerrarOnboarding) {
      await repositorio.marcarOnboarding(contexto.organizacaoId, tx, new Date())
    }
  })
  return ajustes
}

/**
 * Encerra as perguntas iniciais sem mexer em ajuste nenhum — e o "pular".
 *
 * Pular TEM de levar a um sistema funcionando: os padroes sao todos `true`,
 * entao quem pula recebe o sistema de hoje inteiro e nunca mais ve o convite.
 */
export async function pularOnboarding(): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  await comOrg(contexto.organizacaoId, async (tx) => {
    await repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO)
    await repositorio.marcarOnboarding(contexto.organizacaoId, tx, new Date())
  })
}

/**
 * Dados da organização (tela de Configurações): nome, nome fantasia e fuso,
 * numa transação só. O nome mora em `organization` (Better Auth); o resto, no
 * perfil.
 */
export async function atualizarDados(
  entradaBruta: EntradaAtualizarDadosDaOrganizacao,
): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = atualizarDadosDaOrganizacao.parse(entradaBruta)
  await comOrg(contexto.organizacaoId, async (tx) => {
    const renomeou = await repositorio.renomear(contexto.organizacaoId, tx, entrada.nome)
    if (!renomeou) throw naoEncontrado('organização')
    await repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO)
    await repositorio.atualizarPerfil(contexto.organizacaoId, tx, {
      nomeFantasia: entrada.nomeFantasia,
      timezone: entrada.timezone,
    })
  })
}

export async function atualizarPerfil(dados: {
  nomeFantasia?: string | null
  timezone?: string
}): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  await comOrg(contexto.organizacaoId, async (tx) => {
    await repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO)
    await repositorio.atualizarPerfil(contexto.organizacaoId, tx, dados)
  })
}

/**
 * Prepara a organização recém-criada. Idempotente: chamar de novo não duplica
 * nada, então um clique duplo ou um retry de rede não fazem estrago.
 */
export async function prepararOrganizacao(): Promise<{
  categoriasCriadas: number
  canaisCriados: number
}> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  await comOrg(contexto.organizacaoId, (tx) =>
    repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO),
  )

  const categoriasCriadas = await servicoDeCategorias.garantirPadroes([
    ...CATEGORIAS_DE_CUSTO.map((nome) => ({ nome, natureza: 'custo' as const })),
    ...CATEGORIAS_DE_RECEITA.map((nome) => ({ nome, natureza: 'receita' as const })),
  ])

  const canaisCriados = await servicoDeCanais.garantirPadroes([...CANAIS_PADRAO])

  return { categoriasCriadas, canaisCriados }
}

/**
 * Equipe da organização: quem já está dentro e quem foi convidado.
 *
 * Convite e envio de e-mail ficam com o Better Auth (`authClient.organization
 * .inviteMember`), que já gera o token, grava a linha e chama
 * `sendInvitationEmail`. Reimplementar isso aqui seria duplicar o que o plugin
 * faz — e duplicar geração de token é exatamente o tipo de coisa que se faz
 * errado uma vez e se descobre tarde.
 *
 * O que este service faz é a LEITURA, que o plugin não expõe com o nome e o
 * formato que a tela precisa.
 */
export async function equipe(): Promise<EquipeVisivel> {
  const contexto = await getContextoOrg()
  return comOrg(contexto.organizacaoId, async (tx) => ({
    membros: await repositorio.listarMembros(contexto.organizacaoId, tx),
    convites: await repositorio.listarConvites(contexto.organizacaoId, tx),
  }))
}

/**
 * O convite que um link abriu, para a tela de aceite.
 *
 * Usa `semEscopo` porque quem chega aqui pode não pertencer a organização
 * nenhuma ainda — é o caso de uso que o escopo por tenant não cobre, e o mesmo
 * motivo pelo qual as tabelas de autenticação ficam fora do RLS.
 *
 * Ler no servidor, e não pelo `authClient.organization.getInvitation`, resolve
 * um problema concreto: aquele endpoint recusa quando a sessão é de OUTRO
 * e-mail, e a tela acabava dizendo "convite expirou" para quem só estava
 * logado na conta errada. Com a leitura aqui, a tela sabe a diferença entre
 * "não existe", "expirou" e "é para outro e-mail", e diz qual é.
 */
export async function conviteAberto(
  id: string,
): Promise<(repositorio.ConviteAberto & { expirado: boolean }) | null> {
  const convite = await semEscopo((banco) => repositorio.convitePorId(banco, id))
  if (!convite) return null
  return { ...convite, expirado: convite.expiraEm.getTime() < Date.now() }
}
