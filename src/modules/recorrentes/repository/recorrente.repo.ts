/**
 * Único lugar do módulo que fala Drizzle.
 *
 * Regra inviolável nº 3: toda função recebe `organizacaoId` como primeiro
 * argumento e toda query filtra por ele. O RLS é rede de proteção, não
 * substituto — se este `where` sumir, o teste de isolamento quebra o CI.
 *
 * O join com `categoria` é leitura de nome para exibição, do mesmo tipo que
 * `custos/repository` já faz. Nenhum repository de outro módulo é importado, e
 * nada fora de `custo_recorrente` é escrito daqui.
 */
import { and, asc, eq, isNotNull } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { categoria, custoRecorrente, pagamento } from '@/db/schema'
import type { DataISO } from '@/lib/dates'
import type { FormaPagamento } from '@/modules/custos/schema'
import type { CustoRecorrenteVisivel, PagamentoDeMes } from '../types'

const colunas = {
  id: custoRecorrente.id,
  categoriaId: custoRecorrente.categoriaId,
  categoriaNome: categoria.nome,
  categoriaCor: categoria.cor,
  descricao: custoRecorrente.descricao,
  valorCentavos: custoRecorrente.valorCentavos,
  diaVencimento: custoRecorrente.diaVencimento,
  vigenciaInicio: custoRecorrente.vigenciaInicio,
  vigenciaFim: custoRecorrente.vigenciaFim,
  ativo: custoRecorrente.ativo,
  pagarDesde: custoRecorrente.pagarDesde,
}

/** O `date` do Drizzle chega como string 'AAAA-MM-DD'; o tipo é que precisa saber. */
function comoVisivel(linha: {
  id: string
  categoriaId: string
  categoriaNome: string
  categoriaCor: string | null
  descricao: string
  valorCentavos: number
  diaVencimento: number | null
  vigenciaInicio: string
  vigenciaFim: string | null
  ativo: boolean
  pagarDesde: string
}): CustoRecorrenteVisivel {
  return {
    ...linha,
    vigenciaInicio: linha.vigenciaInicio as DataISO,
    vigenciaFim: linha.vigenciaFim === null ? null : (linha.vigenciaFim as DataISO),
    pagarDesde: linha.pagarDesde as DataISO,
  }
}

/** Todo o livro dos custos fixos da organização, do mais antigo ao mais novo. */
export async function pagamentosDosFixos(
  organizacaoId: string,
  executor: Executor,
): Promise<PagamentoDeMes[]> {
  const linhas = await executor
    .select({
      id: pagamento.id,
      custoRecorrenteId: pagamento.custoRecorrenteId,
      competencia: pagamento.competencia,
      valorCentavos: pagamento.valorCentavos,
      dia: pagamento.dia,
      forma: pagamento.forma,
      quita: pagamento.quita,
    })
    .from(pagamento)
    .where(and(eq(pagamento.organizacaoId, organizacaoId), isNotNull(pagamento.custoRecorrenteId)))
    .orderBy(asc(pagamento.dia), asc(pagamento.criadoEm))

  return linhas.flatMap(({ custoRecorrenteId, competencia, forma, ...resto }) =>
    custoRecorrenteId && competencia
      ? [{ ...resto, custoRecorrenteId, competencia, forma: forma as FormaPagamento | null }]
      : [],
  )
}

/** Segura o custo até o fim da transação: dois "Pagar" no mesmo mês não somam juntos. */
export async function travar(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .select({ id: custoRecorrente.id })
    .from(custoRecorrente)
    .where(and(eq(custoRecorrente.organizacaoId, organizacaoId), eq(custoRecorrente.id, id)))
    .for('update')
  return linhas.length > 0
}

export async function lancamentosDoMes(
  organizacaoId: string,
  executor: Executor,
  id: string,
  competencia: string,
): Promise<Array<{ valorCentavos: number; quita: boolean }>> {
  return executor
    .select({ valorCentavos: pagamento.valorCentavos, quita: pagamento.quita })
    .from(pagamento)
    .where(
      and(
        eq(pagamento.organizacaoId, organizacaoId),
        eq(pagamento.custoRecorrenteId, id),
        eq(pagamento.competencia, competencia),
      ),
    )
}

export async function inserirPagamento(
  organizacaoId: string,
  executor: Executor,
  dados: {
    custoRecorrenteId: string
    competencia: string
    valorCentavos: number
    dia: string
    forma: FormaPagamento | null
    quita: boolean
    criadoPor: string
  },
): Promise<void> {
  const { criadoPor, ...campos } = dados
  await executor
    .insert(pagamento)
    .values({ organizacaoId, ...campos, criadoPor, atualizadoPor: criadoPor })
}

/** Só apaga lançamento de custo fixo: o de custo de evento tem regra própria. */
export async function excluirPagamento(
  organizacaoId: string,
  executor: Executor,
  pagamentoId: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(pagamento)
    .where(
      and(
        eq(pagamento.organizacaoId, organizacaoId),
        eq(pagamento.id, pagamentoId),
        isNotNull(pagamento.custoRecorrenteId),
      ),
    )
    .returning({ id: pagamento.id })
  return linhas.length > 0
}

export async function temPagamentos(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .select({ id: pagamento.id })
    .from(pagamento)
    .where(and(eq(pagamento.organizacaoId, organizacaoId), eq(pagamento.custoRecorrenteId, id)))
    .limit(1)
  return linhas.length > 0
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: { incluirInativos?: boolean | undefined } = {},
): Promise<CustoRecorrenteVisivel[]> {
  const condicoes = [eq(custoRecorrente.organizacaoId, organizacaoId)]
  if (!filtro.incluirInativos) condicoes.push(eq(custoRecorrente.ativo, true))

  const linhas = await executor
    .select(colunas)
    .from(custoRecorrente)
    .innerJoin(categoria, eq(categoria.id, custoRecorrente.categoriaId))
    .where(and(...condicoes))
    .orderBy(asc(custoRecorrente.vigenciaInicio), asc(custoRecorrente.descricao))

  return linhas.map(comoVisivel)
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<CustoRecorrenteVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(custoRecorrente)
    .innerJoin(categoria, eq(categoria.id, custoRecorrente.categoriaId))
    .where(and(eq(custoRecorrente.organizacaoId, organizacaoId), eq(custoRecorrente.id, id)))
    .limit(1)

  const linha = linhas[0]
  return linha ? comoVisivel(linha) : null
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: {
    categoriaId: string
    descricao: string
    valorCentavos: number
    diaVencimento: number | null
    vigenciaInicio: string
    vigenciaFim: string | null
    /** Sem ele, vale o padrão da coluna: o mês corrente. */
    pagarDesde?: string
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(custoRecorrente)
    .values({
      organizacaoId,
      categoriaId: dados.categoriaId,
      descricao: dados.descricao,
      valorCentavos: dados.valorCentavos,
      diaVencimento: dados.diaVencimento,
      vigenciaInicio: dados.vigenciaInicio,
      vigenciaFim: dados.vigenciaFim,
      ...(dados.pagarDesde !== undefined && { pagarDesde: dados.pagarDesde }),
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: custoRecorrente.id })

  const criado = linhas[0]
  if (!criado) throw new Error('insert de custo recorrente não devolveu id')
  return criado.id
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    categoriaId?: string | undefined
    descricao?: string | undefined
    valorCentavos?: number | undefined
    diaVencimento?: number | null | undefined
    vigenciaInicio?: string | undefined
    vigenciaFim?: string | null | undefined
    ativo?: boolean | undefined
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(custoRecorrente)
    .set({
      ...(dados.categoriaId !== undefined && { categoriaId: dados.categoriaId }),
      ...(dados.descricao !== undefined && { descricao: dados.descricao }),
      ...(dados.valorCentavos !== undefined && { valorCentavos: dados.valorCentavos }),
      ...(dados.diaVencimento !== undefined && { diaVencimento: dados.diaVencimento }),
      ...(dados.vigenciaInicio !== undefined && { vigenciaInicio: dados.vigenciaInicio }),
      ...(dados.vigenciaFim !== undefined && { vigenciaFim: dados.vigenciaFim }),
      ...(dados.ativo !== undefined && { ativo: dados.ativo }),
      atualizadoPor: dados.atualizadoPor,
    })
    .where(and(eq(custoRecorrente.organizacaoId, organizacaoId), eq(custoRecorrente.id, id)))
    .returning({ id: custoRecorrente.id })

  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(custoRecorrente)
    .where(and(eq(custoRecorrente.organizacaoId, organizacaoId), eq(custoRecorrente.id, id)))
    .returning({ id: custoRecorrente.id })

  return linhas.length > 0
}
