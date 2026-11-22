/**
 * Orquestra: contexto da organização, papel, transação, repository.
 * Nenhuma query mora aqui, nenhum cálculo tampouco.
 */
import { comOrg } from '@/db/escopo'
import { hojeISO } from '@/lib/dates'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import {
  competenciasACobrar,
  competenciaValida,
  pagamentoQuitaOMes,
  primeiroMesCobrado,
  situacaoDoMes,
  vencimentoDaCompetencia,
} from '../domain/competencia'
import * as repositorio from '../repository/recorrente.repo'
import {
  atualizarCustoRecorrente,
  criarCustoRecorrente,
  filtroRecorrentes,
  pagarCompetencia,
  type EntradaAtualizarCustoRecorrente,
  type EntradaCriarCustoRecorrente,
  type EntradaPagarCompetencia,
} from '../schema'
import type { ContaFixaVisivel, CustoRecorrenteVisivel, PagamentoDeMes } from '../types'

export async function listar(filtroBruto: unknown = {}): Promise<CustoRecorrenteVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroRecorrentes.parse(filtroBruto)
  return comOrg(contexto, (tx) =>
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

  return comOrg(contexto, async (tx) => {
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      categoriaId: entrada.categoriaId,
      descricao: entrada.descricao,
      valorCentavos: entrada.valorCentavos,
      diaVencimento: entrada.diaVencimento,
      vigenciaInicio: entrada.vigenciaInicio,
      vigenciaFim: entrada.vigenciaFim,
      pagarDesde: primeiroMesCobrado(entrada.vigenciaInicio, hojeISO(contexto.timezone)),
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

  return comOrg(contexto, async (tx) => {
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
 * Exclusão de verdade, enquanto nenhum dinheiro passou por ele.
 *
 * Sem pagamento, o custo não classifica histórico nenhum: é recalculado a cada
 * apuração a partir da vigência, e o mês passa a ser calculado sem ele. COM
 * pagamento, apagar levaria o registro do que saiu do caixa: ele é desativado,
 * some da apuração e da fila do mesmo jeito, e o livro fica.
 *
 * Para tirar um custo do mês que vem **sem** mexer nos meses passados, o
 * caminho é preencher `vigenciaFim`, não excluir. A tela oferece os dois.
 */
export async function excluir(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto, async (tx) => {
    if (await repositorio.temPagamentos(contexto.organizacaoId, tx, id)) {
      const desativou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
        ativo: false,
        atualizadoPor: contexto.usuarioId,
      })
      if (!desativou) throw naoEncontrado('custo recorrente')
      return
    }
    const excluiu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!excluiu) throw naoEncontrado('custo recorrente')
  })
}

/** O livro dos custos fixos, para o Mensal dizer o que foi pago em cada mês. */
export async function listarPagamentos(): Promise<PagamentoDeMes[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) => repositorio.pagamentosDosFixos(contexto.organizacaoId, tx))
}

/**
 * Os meses de custo fixo ainda em aberto, para a fila de Contas a pagar.
 *
 * Membro restrito recebe lista vazia: o RLS esconde o custo fixo dele, como já
 * esconde o Mensal inteiro.
 */
export async function contasEmAberto(): Promise<ContaFixaVisivel[]> {
  const contexto = await getContextoOrg()
  const hoje = hojeISO(contexto.timezone)

  const [custos, pagamentos] = await comOrg(contexto, async (tx) => [
    await repositorio.listar(contexto.organizacaoId, tx),
    await repositorio.pagamentosDosFixos(contexto.organizacaoId, tx),
  ] as const)

  const doMes = new Map<string, PagamentoDeMes[]>()
  for (const pagamento of pagamentos) {
    const chave = `${pagamento.custoRecorrenteId}:${pagamento.competencia}`
    doMes.set(chave, [...(doMes.get(chave) ?? []), pagamento])
  }

  return custos.flatMap((custo) =>
    competenciasACobrar(custo, hoje).flatMap((competencia) => {
      const chave = `${custo.id}:${competencia}`
      const lancamentos = doMes.get(chave) ?? []
      const situacao = situacaoDoMes(custo.valorCentavos, lancamentos)
      if (situacao.quitado) return []
      return [
        {
          chave,
          custoRecorrenteId: custo.id,
          competencia,
          descricao: custo.descricao,
          categoriaId: custo.categoriaId,
          categoriaNome: custo.categoriaNome,
          categoriaCor: custo.categoriaCor,
          dataVencimento: vencimentoDaCompetencia(custo.diaVencimento, competencia),
          valorCentavos: custo.valorCentavos,
          pagoCentavos: situacao.pagoCentavos,
          emAbertoCentavos: situacao.emAbertoCentavos,
          pagamentos: lancamentos.map(({ id, valorCentavos, dia, forma, quita }) => ({
            id,
            valorCentavos,
            dia,
            forma,
            quita,
          })),
        },
      ]
    }),
  )
}

/** Paga um mês, em parte ou por inteiro, ou o dispensa ("não houve este mês"). */
export async function pagarMes(id: string, entradaBruta: EntradaPagarCompetencia): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = pagarCompetencia.parse(entradaBruta)

  await comOrg(contexto, async (tx) => {
    if (!(await repositorio.travar(contexto.organizacaoId, tx, id))) {
      throw naoEncontrado('custo recorrente')
    }
    const custo = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!custo) throw naoEncontrado('custo recorrente')
    if (!competenciaValida(custo, entrada.competencia)) {
      throw regraDeNegocio('este custo fixo não vale nesse mês')
    }

    const lancamentos = await repositorio.lancamentosDoMes(
      contexto.organizacaoId,
      tx,
      id,
      entrada.competencia,
    )
    const situacao = situacaoDoMes(custo.valorCentavos, lancamentos)
    if (situacao.quitado) throw regraDeNegocio('este mês já está encerrado')

    if (entrada.dispensar) {
      if (situacao.pagoCentavos > 0) {
        throw regraDeNegocio('este mês já tem pagamento; remova-o antes de dispensar')
      }
      await repositorio.inserirPagamento(contexto.organizacaoId, tx, {
        custoRecorrenteId: id,
        competencia: entrada.competencia,
        valorCentavos: 0,
        dia: hojeISO(contexto.timezone),
        forma: null,
        quita: true,
        criadoPor: contexto.usuarioId,
      })
      return
    }

    await repositorio.inserirPagamento(contexto.organizacaoId, tx, {
      custoRecorrenteId: id,
      competencia: entrada.competencia,
      valorCentavos: entrada.valorCentavos,
      dia: entrada.dataPagamento,
      forma: entrada.formaPagamento,
      quita: pagamentoQuitaOMes(
        custo.valorCentavos,
        situacao.pagoCentavos,
        entrada.valorCentavos,
        entrada.quitar,
      ),
      criadoPor: contexto.usuarioId,
    })
  })
}

/** Tira um lançamento: o mês volta a ficar em aberto pelo que faltar. */
export async function excluirPagamento(pagamentoId: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto, async (tx) => {
    const removeu = await repositorio.excluirPagamento(contexto.organizacaoId, tx, pagamentoId)
    if (!removeu) throw naoEncontrado('pagamento')
  })
}
