/**
 * Orquestra: contexto da organização, papel, transação, repository.
 * Nenhuma query mora aqui, nenhum cálculo tampouco.
 */
import { comOrg } from '@/db/escopo'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as repositorio from '../repository/recorrente.repo'
import {
  atualizarCustoRecorrente,
  criarCustoRecorrente,
  filtroRecorrentes,
  type EntradaAtualizarCustoRecorrente,
  type EntradaCriarCustoRecorrente,
} from '../schema'
import type { CustoRecorrenteVisivel } from '../types'

export async function listar(filtroBruto: unknown = {}): Promise<CustoRecorrenteVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroRecorrentes.parse(filtroBruto)
  return comOrg(contexto.organizacaoId, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, filtro),
  )
}

export async function criar(
  entradaBruta: EntradaCriarCustoRecorrente,
): Promise<CustoRecorrenteVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = criarCustoRecorrente.parse(entradaBruta)

  if (entrada.vigenciaFim !== null && entrada.vigenciaFim < entrada.vigenciaInicio) {
    throw regraDeNegocio('o fim da vigência precisa vir depois do início')
  }

  // Chama o SERVICE de categorias, não o repository dele (regra nº 2).
  await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'custo')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      categoriaId: entrada.categoriaId,
      descricao: entrada.descricao,
      valorCentavos: entrada.valorCentavos,
      diaVencimento: entrada.diaVencimento,
      vigenciaInicio: entrada.vigenciaInicio,
      vigenciaFim: entrada.vigenciaFim,
      criadoPor: contexto.usuarioId,
    })
    const criado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('custo recorrente')
    return criado
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarCustoRecorrente,
): Promise<CustoRecorrenteVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = atualizarCustoRecorrente.parse(entradaBruta)

  if (entrada.categoriaId !== undefined) {
    await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'custo')
  }

  return comOrg(contexto.organizacaoId, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('custo recorrente')

    // Quando só uma das duas datas vem no PATCH, a outra é a que já está
    // gravada — a validação precisa considerar o par final, não o pedaço.
    const inicio = entrada.vigenciaInicio ?? atual.vigenciaInicio
    const fim = entrada.vigenciaFim !== undefined ? entrada.vigenciaFim : atual.vigenciaFim
    if (fim !== null && fim < inicio) {
      throw regraDeNegocio('o fim da vigência precisa vir depois do início')
    }

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...entrada,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('custo recorrente')

    const novo = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!novo) throw naoEncontrado('custo recorrente')
    return novo
  })
}

/**
 * Exclusão de verdade, diferente de categoria.
 *
 * Custo recorrente não classifica histórico nenhum: ele é recalculado a cada
 * apuração a partir da vigência. Apagar um não altera mês fechado — o mês passa
 * a ser calculado sem ele, que é justamente o que quem apaga quer.
 *
 * Para tirar um custo do mês que vem **sem** mexer nos meses passados, o
 * caminho é preencher `vigenciaFim`, não excluir. A tela oferece os dois.
 */
export async function excluir(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto.organizacaoId, async (tx) => {
    const excluiu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!excluiu) throw naoEncontrado('custo recorrente')
  })
}
