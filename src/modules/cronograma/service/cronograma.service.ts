/**
 * Orquestra o cronograma: contexto, papel, transação, repository.
 *
 * Aqui mora a conversão hora local ↔ UTC. O post é marcado para "18h de
 * sexta" no fuso da ORGANIZAÇÃO — quem edita a campanha de um cliente de São
 * Paulo enquanto viaja não pode deslocar o horário dos posts.
 */
import { comOrg } from '@/db/escopo'
import {
  dataISODeInstante,
  localParaUtc,
  utcParaInputLocal,
  type DataISO,
} from '@/lib/dates'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg, type ContextoOrg } from '@/lib/tenant'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as repositorio from '../repository/cronograma.repo'
import {
  atualizarCampanha,
  atualizarPost,
  criarCampanha,
  criarPost,
  type EntradaAtualizarCampanha,
  type EntradaAtualizarPost,
  type EntradaCriarCampanha,
  type EntradaCriarPost,
} from '../schema'
import type { CampanhaVisivel, CronogramaDoEvento, PostVisivel } from '../types'

/** A linha do banco vira o que a tela usa: acrescenta o dia civil no fuso. */
function comoVisivel(linha: repositorio.LinhaDePost, timezone: string): PostVisivel {
  return { ...linha, dia: dataISODeInstante(linha.dataHora, timezone) }
}

export async function doEvento(eventoId: string): Promise<CronogramaDoEvento> {
  const contexto = await getContextoOrg()

  return comOrg(contexto.organizacaoId, async (tx) => {
    const campanha = await repositorio.campanhaDoEvento(contexto.organizacaoId, tx, eventoId)
    if (!campanha) return { campanha: null, posts: [] }

    const linhas = await repositorio.postsDaCampanha(contexto.organizacaoId, tx, campanha.id)
    return { campanha, posts: linhas.map((linha) => comoVisivel(linha, contexto.timezone)) }
  })
}

export async function criar(entradaBruta: EntradaCriarCampanha): Promise<CampanhaVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = criarCampanha.parse(entradaBruta)

  if (entrada.dataFim < entrada.dataInicio) {
    throw regraDeNegocio('o fim da campanha precisa vir depois do início')
  }

  // Chama o SERVICE de eventos, não o repository dele (regra nº 2). Isto
  // também garante que o evento é da organização da sessão.
  await servicoDeEventos.obter(entrada.eventoId)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const existente = await repositorio.campanhaDoEvento(
      contexto.organizacaoId,
      tx,
      entrada.eventoId,
    )
    // Uma campanha por evento. A tabela não tem unique, então a regra mora
    // aqui — e devolver a existente é mais útil que estourar erro para quem
    // clicou duas vezes.
    if (existente) return existente

    const id = await repositorio.inserirCampanha(contexto.organizacaoId, tx, {
      eventoId: entrada.eventoId,
      nome: entrada.nome ?? null,
      dataInicio: entrada.dataInicio,
      dataFim: entrada.dataFim,
      criadoPor: contexto.usuarioId,
    })

    const criada = await repositorio.campanhaPorId(contexto.organizacaoId, tx, id)
    if (!criada) throw naoEncontrado('campanha')
    return criada
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarCampanha,
): Promise<CampanhaVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = atualizarCampanha.parse(entradaBruta)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const atual = await repositorio.campanhaPorId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('campanha')

    const inicio = entrada.dataInicio ?? atual.dataInicio
    const fim = entrada.dataFim ?? atual.dataFim
    if (fim < inicio) throw regraDeNegocio('o fim da campanha precisa vir depois do início')

    await repositorio.atualizarCampanha(contexto.organizacaoId, tx, id, {
      ...(entrada.nome !== undefined && { nome: entrada.nome ?? null }),
      dataInicio: inicio,
      dataFim: fim,
      atualizadoPor: contexto.usuarioId,
    })

    const nova = await repositorio.campanhaPorId(contexto.organizacaoId, tx, id)
    if (!nova) throw naoEncontrado('campanha')
    return nova
  })
}

// --------------------------------------------------------------------------
// Posts
// --------------------------------------------------------------------------

/**
 * O post precisa cair dentro da janela da campanha.
 *
 * Sem isso, um post marcado fora da janela some da grade sem aviso — o usuário
 * salva, o chip não aparece em lugar nenhum, e ele conclui que o sistema perdeu
 * o dado. Melhor recusar com a frase explicando o porquê.
 */
async function exigirDentroDaJanela(
  contexto: ContextoOrg,
  campanhaId: string,
  dataHoraLocal: string,
  executor: Parameters<typeof repositorio.campanhaPorId>[1],
): Promise<CampanhaVisivel> {
  const campanha = await repositorio.campanhaPorId(contexto.organizacaoId, executor, campanhaId)
  if (!campanha) throw naoEncontrado('campanha')

  const dia = dataHoraLocal.slice(0, 10) as DataISO
  if (dia < campanha.dataInicio || dia > campanha.dataFim) {
    throw regraDeNegocio('esse dia está fora da janela da campanha; ajuste a janela primeiro')
  }
  return campanha
}

export async function criarPostPlanejado(entradaBruta: EntradaCriarPost): Promise<PostVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = criarPost.parse(entradaBruta)

  await servicoDeCanais.exigirAtivo(entrada.canalId)

  return comOrg(contexto.organizacaoId, async (tx) => {
    await exigirDentroDaJanela(contexto, entrada.campanhaId, entrada.dataHoraLocal, tx)

    const id = await repositorio.inserirPost(contexto.organizacaoId, tx, {
      campanhaId: entrada.campanhaId,
      canalId: entrada.canalId,
      dataHora: localParaUtc(entrada.dataHoraLocal, contexto.timezone),
      titulo: entrada.titulo ?? null,
      observacao: entrada.observacao ?? null,
      criadoPor: contexto.usuarioId,
    })

    const criado = await repositorio.postPorId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('post')
    return comoVisivel(criado, contexto.timezone)
  })
}

export async function atualizarPostPlanejado(
  id: string,
  entradaBruta: EntradaAtualizarPost,
): Promise<PostVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = atualizarPost.parse(entradaBruta)

  if (entrada.canalId !== undefined) await servicoDeCanais.exigirAtivo(entrada.canalId)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const atual = await repositorio.postPorId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('post')

    if (entrada.dataHoraLocal !== undefined) {
      await exigirDentroDaJanela(contexto, atual.campanhaId, entrada.dataHoraLocal, tx)
    }

    await repositorio.atualizarPost(contexto.organizacaoId, tx, id, {
      ...(entrada.canalId !== undefined && { canalId: entrada.canalId }),
      ...(entrada.dataHoraLocal !== undefined && {
        dataHora: localParaUtc(entrada.dataHoraLocal, contexto.timezone),
      }),
      ...(entrada.titulo !== undefined && { titulo: entrada.titulo ?? null }),
      ...(entrada.observacao !== undefined && { observacao: entrada.observacao ?? null }),
      ...(entrada.status !== undefined && { status: entrada.status }),
      atualizadoPor: contexto.usuarioId,
    })

    const novo = await repositorio.postPorId(contexto.organizacaoId, tx, id)
    if (!novo) throw naoEncontrado('post')
    return comoVisivel(novo, contexto.timezone)
  })
}

export async function excluirPostPlanejado(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto.organizacaoId, async (tx) => {
    const excluiu = await repositorio.excluirPost(contexto.organizacaoId, tx, id)
    if (!excluiu) throw naoEncontrado('post')
  })
}

/**
 * A hora local de um post, no formato que o `<input type="datetime-local">`
 * espera. Fica no service e não no componente porque depende do fuso da
 * organização, que só o servidor conhece com segurança.
 */
export function horaLocalDoPost(post: PostVisivel, timezone: string): string {
  return utcParaInputLocal(post.dataHora, timezone)
}
