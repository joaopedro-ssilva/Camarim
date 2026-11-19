import { comOrg, semEscopo } from '@/db/escopo'
import { TIMEZONE_PADRAO } from '@/lib/dates'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { dataISODeInstante } from '@/lib/dates'
import { trocarPapelDoMembro } from '@/lib/papel-de-membro'
import { apagarImagem, guardarImagem } from '@/lib/armazenamento'
import { prepararImagem } from '@/lib/imagem'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as repoAcessos from '../repository/acesso.repo'
import * as repositorio from '../repository/organizacao.repo'
import {
  ajustesDaLinha,
  atualizarAjustes,
  atualizarDadosDaOrganizacao,
  type AjustesDeTela,
  type EntradaAtualizarAjustes,
  type EntradaAtualizarDadosDaOrganizacao,
  definirAcessoAoEvento as definirAcessoAoEvento_,
  definirModoDeAcesso as definirModoDeAcesso_,
  idDaUrl,
  type EntradaDefinirAcessoAoEvento,
  type EntradaDefinirModoDeAcesso,
} from '../schema'
import type { EquipeVisivel, EventoParaAcesso } from '../types'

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
  logoUrl: string | null
  timezone: string
  criadoEm: Date | null
  ajustes: AjustesDeTela
  onboardingEm: Date | null
}> {
  const contexto = await getContextoOrg()
  const perfil = await comOrg(contexto, (tx) =>
    repositorio.obterPerfil(contexto.organizacaoId, tx),
  )
  return {
    nomeFantasia: perfil?.nomeFantasia ?? null,
    logoUrl: perfil?.logoUrl ?? null,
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
  await comOrg(contexto, async (tx) => {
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
  await comOrg(contexto, async (tx) => {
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
  await comOrg(contexto, async (tx) => {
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
  await comOrg(contexto, async (tx) => {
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

  await comOrg(contexto, (tx) =>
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
  return comOrg(contexto, async (tx) => {
    const membros = await repositorio.listarMembros(contexto.organizacaoId, tx)
    const restricoes = await repoAcessos.resumoDeRestricoes(contexto.organizacaoId, tx)
    return {
      membros: membros.map((membro) => ({
        ...membro,
        restrito: restricoes.has(membro.usuarioId),
        eventosLiberados: restricoes.get(membro.usuarioId) ?? 0,
      })),
      convites: await repositorio.listarConvites(contexto.organizacaoId, tx),
    }
  })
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

/**
 * Muda o ACESSO de um membro: gestor, visualizador ou por evento.
 *
 * Só o dono (`gerenciar_membros`), e o banco confere de novo: as policies de
 * acesso.sql só deixam o dono escrever em `membro_restrito`.
 *
 * Não é uma transação só — o papel mora no Better Auth, que tem a própria
 * conexão. Então a ordem é a que deixa o meio do caminho SEGURO: para restringir,
 * primeiro a restrição, depois o papel; para liberar, primeiro o papel, depois
 * a restrição. Se a segunda parte falhar, a pessoa fica com MENOS acesso do que
 * devia, nunca com mais.
 */
export async function definirModoDeAcesso(
  membroIdBruto: string,
  entradaBruta: EntradaDefinirModoDeAcesso,
): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_membros')
  const membroId = idDaUrl.parse(membroIdBruto)
  const { acesso } = definirModoDeAcesso_.parse(entradaBruta)

  const membro = await comOrg(contexto, (tx) =>
    repoAcessos.membroPorId(contexto.organizacaoId, tx, membroId),
  )
  if (!membro) throw naoEncontrado('membro')
  if (membro.papel === 'owner') {
    throw regraDeNegocio('o dono vê e edita tudo, e é quem libera o acesso dos outros')
  }

  if (acesso === 'por_evento') {
    await comOrg(contexto, (tx) =>
      repoAcessos.restringir(contexto.organizacaoId, tx, membro.usuarioId, contexto.usuarioId),
    )
    if (membro.papel !== 'member') await trocarPapelDoMembro(membroId, 'member')
    return
  }

  if (membro.papel !== acesso) await trocarPapelDoMembro(membroId, acesso)
  await comOrg(contexto, (tx) =>
    repoAcessos.liberarTudo(contexto.organizacaoId, tx, membro.usuarioId),
  )
}

/**
 * Torna um membro DONO, ao lado de quem já é.
 *
 * É o caminho para passar a posse: sem ele, se o único dono deixasse a produtora,
 * ninguém mais convidava, removia ou excluía nada. Dono a mais é seguro — o
 * Better Auth aceita vários — e passar a posse vira dois passos que se desfazem:
 * tornar o outro dono, e depois deixar de ser (`deixarDeSerDono`).
 *
 * A ordem é a de `definirModoDeAcesso` ao liberar: primeiro o papel, depois a
 * restrição por evento sai (dono vê tudo, e a policy já o trata assim).
 */
export async function tornarDono(membroIdBruto: string): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_membros')
  const membroId = idDaUrl.parse(membroIdBruto)

  const membro = await comOrg(contexto, (tx) =>
    repoAcessos.membroPorId(contexto.organizacaoId, tx, membroId),
  )
  if (!membro) throw naoEncontrado('membro')
  if (membro.papel === 'owner') throw regraDeNegocio('essa pessoa já é dona')

  await trocarPapelDoMembro(membroId, 'owner')
  await comOrg(contexto, (tx) =>
    repoAcessos.liberarTudo(contexto.organizacaoId, tx, membro.usuarioId),
  )
}

/**
 * Quem é dono passa a gestor — só se houver OUTRO dono. A organização nunca
 * fica sem dono: o Better Auth também recusa rebaixar o último, mas aqui a
 * pessoa recebe a frase certa em vez de um erro genérico.
 */
export async function deixarDeSerDono(): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_membros')
  const membros = await comOrg(contexto, (tx) =>
    repositorio.listarMembros(contexto.organizacaoId, tx),
  )
  const eu = membros.find((membro) => membro.usuarioId === contexto.usuarioId)
  if (!eu) throw naoEncontrado('membro')
  if (membros.filter((membro) => membro.papel === 'owner').length < 2) {
    throw regraDeNegocio('você é o único dono; torne outra pessoa dona antes')
  }
  await trocarPapelDoMembro(eu.id, 'admin')
}

/**
 * Os eventos da produtora, cada um com o papel deste membro nele — a janela
 * "quais eventos esta pessoa vê". Arquivados ficam de fora: liberar um evento
 * que ninguém mais abre não tem efeito que se veja.
 */
export async function eventosDoMembro(membroIdBruto: string): Promise<EventoParaAcesso[]> {
  const contexto = await contextoComPermissao('gerenciar_membros')
  const membroId = idDaUrl.parse(membroIdBruto)
  const membro = await comOrg(contexto, (tx) =>
    repoAcessos.membroPorId(contexto.organizacaoId, tx, membroId),
  )
  if (!membro) throw naoEncontrado('membro')

  const [eventos, acessos] = await Promise.all([
    servicoDeEventos.listar({}),
    comOrg(contexto, (tx) =>
      repoAcessos.acessosDoUsuario(contexto.organizacaoId, tx, membro.usuarioId),
    ),
  ])
  const papelPorEvento = new Map(acessos.map((acesso) => [acesso.eventoId, acesso.papel]))

  return eventos
    .map((evento) => ({
      id: evento.id,
      nome: evento.nome,
      cor: evento.cor,
      dia: dataISODeInstante(evento.dataInicio, contexto.timezone),
      status: evento.status,
      papel: papelPorEvento.get(evento.id) ?? null,
    }))
    .sort((a, b) => b.dia.localeCompare(a.dia))
}

/** Libera, troca ou tira (`papel: null`) o acesso de um membro a um evento. */
export async function definirAcessoAoEvento(
  membroIdBruto: string,
  eventoIdBruto: string,
  entradaBruta: EntradaDefinirAcessoAoEvento,
): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_membros')
  const membroId = idDaUrl.parse(membroIdBruto)
  const eventoId = idDaUrl.parse(eventoIdBruto)
  const { papel } = definirAcessoAoEvento_.parse(entradaBruta)
  // O evento tem de ser DESTA organização: `obter` lê dentro do escopo e diz
  // "não encontrado" para o resto. O banco confere de novo pela chave composta
  // acesso_a_evento_evento_da_organizacao (constraints.sql).
  if (papel !== null) await servicoDeEventos.obter(eventoId)

  await comOrg(contexto, async (tx) => {
    const membro = await repoAcessos.membroPorId(contexto.organizacaoId, tx, membroId)
    if (!membro) throw naoEncontrado('membro')
    if (papel === null) {
      await repoAcessos.removerAcesso(contexto.organizacaoId, tx, eventoId, membro.usuarioId)
      return
    }
    await repoAcessos.definirAcesso(contexto.organizacaoId, tx, {
      eventoId,
      usuarioId: membro.usuarioId,
      papel,
      autorId: contexto.usuarioId,
    })
  })
}

/**
 * Logo da produtora. Mesmo papel que mexe nos dados da organização
 * (`gerenciar_cadastros`: dono e gestor). Mesma ordem da foto do cartaz
 * (eventos/service `definirCapa`): a antiga só sai depois que a nova está no banco.
 */
export async function definirLogo(bytes: Buffer): Promise<{ logoUrl: string }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const imagem = await prepararImagem(bytes, 'logo')
  const anterior = await obterPerfil()

  const url = await guardarImagem(contexto.organizacaoId, 'logo', imagem)
  try {
    await comOrg(contexto, async (tx) => {
      await repositorio.garantirPerfil(contexto.organizacaoId, tx, TIMEZONE_PADRAO)
      await repositorio.atualizarPerfil(contexto.organizacaoId, tx, { logoUrl: url })
    })
  } catch (erro) {
    await apagarImagem(url)
    throw erro
  }
  await apagarImagem(anterior.logoUrl)
  return { logoUrl: url }
}

/** Volta ao quadrado com as iniciais. */
export async function removerLogo(): Promise<{ logoUrl: null }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const anterior = await obterPerfil()
  await comOrg(contexto, (tx) =>
    repositorio.atualizarPerfil(contexto.organizacaoId, tx, { logoUrl: null }),
  )
  await apagarImagem(anterior.logoUrl)
  return { logoUrl: null }
}
