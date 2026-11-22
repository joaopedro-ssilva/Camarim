import { comOrg } from '@/db/escopo'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import { hojeISO, intervaloDoMes } from '@/lib/dates'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as repositorio from '../repository/receita.repo'
import {
  atualizarReceita,
  criarReceita,
  registrarRecebimento,
  reordenarReceitas,
  type EntradaAtualizarReceita,
  type EntradaCriarReceita,
  type EntradaRegistrarRecebimento,
  type EntradaReordenarReceitas,
} from '../schema'
import type {
  ContaAReceber,
  ReceitaPorCanal,
  ReceitaPorCategoria,
  ReceitaVisivel,
} from '../types'

export async function listarDoEvento(eventoId: string): Promise<ReceitaVisivel[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) =>
    repositorio.listarDoEvento(contexto.organizacaoId, tx, eventoId),
  )
}

export async function criar(entradaBruta: EntradaCriarReceita): Promise<ReceitaVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = criarReceita.parse(entradaBruta)

  await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'receita')
  if (entrada.canalId) await servicoDeCanais.exigirAtivo(entrada.canalId)

  return comOrg(contexto, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, entrada.eventoId)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      eventoId: entrada.eventoId,
      categoriaId: entrada.categoriaId,
      descricao: entrada.descricao,
      comprador: entrada.comprador,
      observacoes: entrada.observacoes,
      canalId: entrada.canalId,
      valorPrevistoCentavos: entrada.valorPrevistoCentavos,
      valorRealizadoCentavos: entrada.valorRealizadoCentavos ?? null,
      recebeEm: entrada.recebeEm,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criada) throw naoEncontrado('receita')
    return criada
  })
}

/** PATCH da linha isolada, disparado a cada célula editada na grade. */
export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarReceita,
): Promise<ReceitaVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = atualizarReceita.parse(entradaBruta)

  if (entrada.categoriaId) {
    await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'receita')
  }
  if (entrada.canalId) await servicoDeCanais.exigirAtivo(entrada.canalId)

  // Tirar o prazo tira também o "caiu": sem prazo, a linha volta a ser entrada na hora.
  const recebidoEm = entrada.caiuHoje
    ? hojeISO(contexto.timezone)
    : entrada.recebeEm === null
      ? null
      : entrada.recebidoEm

  return comOrg(contexto, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(entrada.recebeEm !== undefined && { recebeEm: entrada.recebeEm }),
      ...(recebidoEm !== undefined && { recebidoEm }),
      ...(entrada.categoriaId !== undefined && { categoriaId: entrada.categoriaId }),
      ...(entrada.descricao !== undefined && { descricao: entrada.descricao }),
      ...(entrada.comprador !== undefined && { comprador: entrada.comprador }),
      ...(entrada.observacoes !== undefined && { observacoes: entrada.observacoes }),
      ...(entrada.canalId !== undefined && { canalId: entrada.canalId }),
      ...(entrada.valorPrevistoCentavos !== undefined && {
        valorPrevistoCentavos: entrada.valorPrevistoCentavos,
      }),
      ...(entrada.valorRealizadoCentavos !== undefined && {
        valorRealizadoCentavos: entrada.valorRealizadoCentavos,
      }),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('receita')

    const atualizada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atualizada) throw naoEncontrado('receita')
    return atualizada
  })
}

/** Receita de cada evento, para quem precisa da base do custo percentual. */
export async function totaisPorEvento(
  eventoIds: string[],
): Promise<Map<string, { previsto: number; realizado: number }>> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) =>
    repositorio.totaisDosEventos(contexto.organizacaoId, tx, eventoIds),
  )
}

/** O dinheiro que a produtora espera, na ordem de quando deve cair. */
export async function listarAReceber(): Promise<ContaAReceber[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) => repositorio.aReceber(contexto.organizacaoId, tx))
}

/**
 * "Caiu". O valor digitado substitui o da linha porque é o que entrou de verdade:
 * a plataforma repassa líquido, e é esse o número que bate com o extrato.
 */
export async function registrarRecebimentoDaReceita(
  id: string,
  entradaBruta: EntradaRegistrarRecebimento,
): Promise<ReceitaVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = registrarRecebimento.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('receita')
    if (atual.recebidoEm !== null) throw regraDeNegocio('este valor já foi marcado como recebido')

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      valorRealizadoCentavos: entrada.valorCentavos,
      recebeEm: atual.recebeEm ?? entrada.dia,
      recebidoEm: entrada.dia,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('receita')

    const atualizada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atualizada) throw naoEncontrado('receita')
    return atualizada
  })
}

export async function excluir(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_evento')
  await comOrg(contexto, async (tx) => {
    const removeu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!removeu) throw naoEncontrado('receita')
  })
}

export async function reordenar(entradaBruta: EntradaReordenarReceitas): Promise<void> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = reordenarReceitas.parse(entradaBruta)

  await comOrg(contexto, async (tx) => {
    const validos = await repositorio.contarIdsDoEvento(
      contexto.organizacaoId,
      tx,
      entrada.eventoId,
      entrada.ids,
    )
    if (validos !== entrada.ids.length) {
      throw regraDeNegocio('a lista de receitas mudou; recarregue a página e tente de novo')
    }
    await repositorio.gravarOrdem(
      contexto.organizacaoId,
      tx,
      entrada.eventoId,
      entrada.ids,
      contexto.usuarioId,
    )
  })
}

/** Recebido por canal de venda no mês — a tela de Canais. */
export async function recebidoPorCanalNoMes(ano: number, mes: number): Promise<ReceitaPorCanal[]> {
  const contexto = await getContextoOrg()
  const intervalo = intervaloDoMes(ano, mes, contexto.timezone)
  return comOrg(contexto, (tx) =>
    repositorio.recebidoPorCanal(contexto.organizacaoId, tx, intervalo),
  )
}

/** Recebido por categoria no mês — a tela de Categorias. */
export async function recebidoPorCategoriaNoMes(
  ano: number,
  mes: number,
): Promise<ReceitaPorCategoria[]> {
  const contexto = await getContextoOrg()
  const intervalo = intervaloDoMes(ano, mes, contexto.timezone)
  return comOrg(contexto, (tx) =>
    repositorio.recebidoPorCategoria(contexto.organizacaoId, tx, intervalo),
  )
}
