import { comOrg } from '@/db/escopo'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as repositorio from '../repository/receita.repo'
import {
  atualizarReceita,
  criarReceita,
  reordenarReceitas,
  type EntradaAtualizarReceita,
  type EntradaCriarReceita,
  type EntradaReordenarReceitas,
} from '../schema'
import type { ReceitaVisivel } from '../types'

export async function listarDoEvento(eventoId: string): Promise<ReceitaVisivel[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto.organizacaoId, (tx) =>
    repositorio.listarDoEvento(contexto.organizacaoId, tx, eventoId),
  )
}

export async function criar(entradaBruta: EntradaCriarReceita): Promise<ReceitaVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = criarReceita.parse(entradaBruta)

  await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'receita')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, entrada.eventoId)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      eventoId: entrada.eventoId,
      categoriaId: entrada.categoriaId,
      descricao: entrada.descricao,
      comprador: entrada.comprador,
      observacoes: entrada.observacoes,
      valorPrevistoCentavos: entrada.valorPrevistoCentavos,
      valorRealizadoCentavos: entrada.valorRealizadoCentavos ?? null,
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
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = atualizarReceita.parse(entradaBruta)

  if (entrada.categoriaId) {
    await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'receita')
  }

  return comOrg(contexto.organizacaoId, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(entrada.categoriaId !== undefined && { categoriaId: entrada.categoriaId }),
      ...(entrada.descricao !== undefined && { descricao: entrada.descricao }),
      ...(entrada.comprador !== undefined && { comprador: entrada.comprador }),
      ...(entrada.observacoes !== undefined && { observacoes: entrada.observacoes }),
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

export async function excluir(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto.organizacaoId, async (tx) => {
    const removeu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!removeu) throw naoEncontrado('receita')
  })
}

export async function reordenar(entradaBruta: EntradaReordenarReceitas): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = reordenarReceitas.parse(entradaBruta)

  await comOrg(contexto.organizacaoId, async (tx) => {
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
