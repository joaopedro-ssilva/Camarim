/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { categoria, custoEvento, evento, pagamento, pessoa } from '@/db/schema'
import type { FormaPagamento, StatusPagamento, TipoValorCusto } from '../schema'
import type { CustoVisivel, PagamentoVisivel, PendenciaVisivel } from '../types'

const colunas = {
  id: custoEvento.id,
  eventoId: custoEvento.eventoId,
  categoriaId: custoEvento.categoriaId,
  categoriaNome: categoria.nome,
  categoriaCor: categoria.cor,
  pessoaId: custoEvento.pessoaId,
  pessoaNome: pessoa.nome,
  descricao: custoEvento.descricao,
  tipoValor: custoEvento.tipoValor,
  valorOrcadoCentavos: custoEvento.valorOrcadoCentavos,
  percentualBps: custoEvento.percentualBps,
  valorRealizadoCentavos: custoEvento.valorRealizadoCentavos,
  statusPagamento: custoEvento.statusPagamento,
  dataVencimento: custoEvento.dataVencimento,
  dataPagamento: custoEvento.dataPagamento,
  valorPagoCentavos: custoEvento.valorPagoCentavos,
  formaPagamento: custoEvento.formaPagamento,
  comprovanteNome: custoEvento.comprovanteNome,
  ordem: custoEvento.ordem,
}

type LinhaCrua = {
  id: string
  eventoId: string
  categoriaId: string
  categoriaNome: string
  categoriaCor: string | null
  pessoaId: string | null
  pessoaNome: string | null
  descricao: string
  tipoValor: TipoValorCusto
  valorOrcadoCentavos: number
  percentualBps: number
  valorRealizadoCentavos: number | null
  statusPagamento: StatusPagamento
  dataVencimento: string | null
  dataPagamento: string | null
  valorPagoCentavos: number | null
  formaPagamento: string | null
  comprovanteNome: string | null
  ordem: number
}

function paraVisivel(linha: LinhaCrua, pagamentos: PagamentoVisivel[]): CustoVisivel {
  const { formaPagamento, ...resto } = linha
  return {
    ...resto,
    // O CHECK do banco garante o conjunto; o cast só devolve o tipo estreito.
    formaPagamento: formaPagamento as FormaPagamento | null,
    pagamentos,
  }
}

/** O livro de várias contas numa consulta só, para a lista não ir ao banco por linha. */
async function livroDosCustos(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
): Promise<Map<string, PagamentoVisivel[]>> {
  const livro = new Map<string, PagamentoVisivel[]>()
  if (ids.length === 0) return livro

  const linhas = await executor
    .select({
      id: pagamento.id,
      custoEventoId: pagamento.custoEventoId,
      valorCentavos: pagamento.valorCentavos,
      dia: pagamento.dia,
      forma: pagamento.forma,
      quita: pagamento.quita,
    })
    .from(pagamento)
    .where(and(eq(pagamento.organizacaoId, organizacaoId), inArray(pagamento.custoEventoId, ids)))
    .orderBy(asc(pagamento.dia), asc(pagamento.criadoEm))

  for (const { custoEventoId, forma, ...resto } of linhas) {
    if (!custoEventoId) continue
    const lista = livro.get(custoEventoId) ?? []
    lista.push({ ...resto, forma: forma as FormaPagamento | null })
    livro.set(custoEventoId, lista)
  }
  return livro
}

export async function listarDoEvento(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<CustoVisivel[]> {
  const linhas = await executor
    .select(colunas)
    .from(custoEvento)
    .innerJoin(categoria, eq(categoria.id, custoEvento.categoriaId))
    .leftJoin(pessoa, eq(pessoa.id, custoEvento.pessoaId))
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.eventoId, eventoId)))
    .orderBy(asc(custoEvento.ordem), asc(custoEvento.id))
  const livro = await livroDosCustos(organizacaoId, executor, linhas.map((linha) => linha.id))
  return linhas.map((linha) => paraVisivel(linha, livro.get(linha.id) ?? []))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<CustoVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(custoEvento)
    .innerJoin(categoria, eq(categoria.id, custoEvento.categoriaId))
    .leftJoin(pessoa, eq(pessoa.id, custoEvento.pessoaId))
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.id, id)))
    .limit(1)
  const linha = linhas[0]
  if (!linha) return null
  const livro = await livroDosCustos(organizacaoId, executor, [linha.id])
  return paraVisivel(linha, livro.get(linha.id) ?? [])
}

/**
 * Segura a linha até o fim da transação. Dois "Pagar" na mesma conta, em duas
 * abas, leriam o mesmo "já pago" e somariam por cima um do outro.
 */
export async function travar(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .select({ id: custoEvento.id })
    .from(custoEvento)
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.id, id)))
    .for('update')
  return linhas.length > 0
}

export interface DadosPagamento {
  valorCentavos: number
  dia: string
  forma: FormaPagamento | null
  comprovanteNome: string | null
  quita: boolean
  criadoPor: string
}

export async function inserirPagamento(
  organizacaoId: string,
  executor: Executor,
  custoId: string,
  dados: DadosPagamento,
): Promise<void> {
  const { criadoPor, ...campos } = dados
  await executor.insert(pagamento).values({
    organizacaoId,
    custoEventoId: custoId,
    ...campos,
    criadoPor,
    atualizadoPor: criadoPor,
  })
}

/** De que custo é este pagamento. null se não existe ou é de um custo fixo. */
export async function custoDoPagamento(
  organizacaoId: string,
  executor: Executor,
  pagamentoId: string,
): Promise<string | null> {
  const linhas = await executor
    .select({ custoId: pagamento.custoEventoId })
    .from(pagamento)
    .where(and(eq(pagamento.organizacaoId, organizacaoId), eq(pagamento.id, pagamentoId)))
    .limit(1)
  return linhas[0]?.custoId ?? null
}

export async function excluirPagamento(
  organizacaoId: string,
  executor: Executor,
  pagamentoId: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(pagamento)
    .where(and(eq(pagamento.organizacaoId, organizacaoId), eq(pagamento.id, pagamentoId)))
    .returning({ id: pagamento.id })
  return linhas.length > 0
}

/** Desfaz a quitação: sai só o lançamento que encerrou a conta, os parciais ficam. */
export async function excluirQuitacao(
  organizacaoId: string,
  executor: Executor,
  custoId: string,
): Promise<void> {
  await executor
    .delete(pagamento)
    .where(
      and(
        eq(pagamento.organizacaoId, organizacaoId),
        eq(pagamento.custoEventoId, custoId),
        eq(pagamento.quita, true),
      ),
    )
}

/** Corrigir a data de uma conta paga corrige o lançamento que a encerrou. */
export async function moverQuitacao(
  organizacaoId: string,
  executor: Executor,
  custoId: string,
  dia: string,
  atualizadoPor: string,
): Promise<void> {
  await executor
    .update(pagamento)
    .set({ dia, atualizadoPor })
    .where(
      and(
        eq(pagamento.organizacaoId, organizacaoId),
        eq(pagamento.custoEventoId, custoId),
        eq(pagamento.quita, true),
      ),
    )
}

/** Tira a marca de quitação sem apagar o dinheiro (o devido subiu ou a conta reabriu). */
export async function reabrirLancamentos(
  organizacaoId: string,
  executor: Executor,
  custoId: string,
  atualizadoPor: string,
): Promise<void> {
  await executor
    .update(pagamento)
    .set({ quita: false, atualizadoPor })
    .where(
      and(
        eq(pagamento.organizacaoId, organizacaoId),
        eq(pagamento.custoEventoId, custoId),
        eq(pagamento.quita, true),
      ),
    )
}

/**
 * Contas a pagar: as pendências de toda a organização, ordenadas por
 * vencimento. Evento arquivado e cancelado ficam fora — cobrar por um evento
 * que não vai acontecer é ruído.
 */
export async function pendencias(
  organizacaoId: string,
  executor: Executor,
  eventoId?: string,
): Promise<PendenciaVisivel[]> {
  const condicoes = [
    eq(custoEvento.organizacaoId, organizacaoId),
    eq(custoEvento.statusPagamento, 'pendente'),
    isNull(evento.arquivadoEm),
    sql`${evento.status} <> 'cancelado'`,
  ]
  if (eventoId) condicoes.push(eq(custoEvento.eventoId, eventoId))

  const linhas = await executor
    .select({
      ...colunas,
      eventoNome: evento.nome,
      eventoCor: evento.cor,
      eventoStatus: evento.status,
      eventoDataInicio: evento.dataInicio,
    })
    .from(custoEvento)
    .innerJoin(evento, eq(evento.id, custoEvento.eventoId))
    .innerJoin(categoria, eq(categoria.id, custoEvento.categoriaId))
    .leftJoin(pessoa, eq(pessoa.id, custoEvento.pessoaId))
    .where(and(...condicoes))
    // Sem vencimento vai para o fim: o que tem prazo é mais urgente que o que
    // ninguém datou.
    .orderBy(sql`${custoEvento.dataVencimento} asc nulls last`, asc(evento.dataInicio))

  const livro = await livroDosCustos(organizacaoId, executor, linhas.map((linha) => linha.id))

  return linhas.map((linha) => {
    const visivel = paraVisivel(linha, livro.get(linha.id) ?? [])
    return {
      ...visivel,
      eventoNome: linha.eventoNome,
      eventoCor: linha.eventoCor,
      eventoStatus: linha.eventoStatus,
      eventoDataInicio: linha.eventoDataInicio,
      // Custo percentual só ganha valor quando há receita; a tela de contas a
      // pagar recebe esse número já resolvido pelo service.
      // Pagamento parcial desconta do devido: "o restante continua em aberto".
      valorEmAbertoCentavos:
        visivel.tipoValor === 'fixo'
          ? Math.max(
              0,
              (visivel.valorRealizadoCentavos ?? visivel.valorOrcadoCentavos) -
                (visivel.valorPagoCentavos ?? 0),
            )
          : 0,
    }
  })
}

export async function proximaOrdem(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<number> {
  const linhas = await executor
    .select({ maior: sql<number>`coalesce(max(${custoEvento.ordem}), -1)::int` })
    .from(custoEvento)
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.eventoId, eventoId)))
  return (linhas[0]?.maior ?? -1) + 1
}

export interface DadosCusto {
  eventoId: string
  categoriaId: string
  pessoaId: string | null
  descricao: string
  tipoValor: TipoValorCusto
  valorOrcadoCentavos: number
  percentualBps: number
  valorRealizadoCentavos?: number | null
  statusPagamento?: StatusPagamento
  dataVencimento?: string | null
  dataPagamento?: string | null
  ordem?: number
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: DadosCusto & { ordem: number; criadoPor: string },
): Promise<string> {
  const linhas = await executor
    .insert(custoEvento)
    .values({
      organizacaoId,
      eventoId: dados.eventoId,
      categoriaId: dados.categoriaId,
      pessoaId: dados.pessoaId,
      descricao: dados.descricao,
      tipoValor: dados.tipoValor,
      valorOrcadoCentavos: dados.valorOrcadoCentavos,
      percentualBps: dados.percentualBps,
      dataVencimento: dados.dataVencimento ?? null,
      ordem: dados.ordem,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: custoEvento.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de custo não devolveu id')
  return criado.id
}

export interface AlteracoesCusto {
  categoriaId?: string
  pessoaId?: string | null
  descricao?: string
  tipoValor?: TipoValorCusto
  valorOrcadoCentavos?: number
  percentualBps?: number
  valorRealizadoCentavos?: number | null
  statusPagamento?: StatusPagamento
  dataVencimento?: string | null
  dataPagamento?: string | null
  ordem?: number
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: AlteracoesCusto & { atualizadoPor: string },
): Promise<boolean> {
  const { atualizadoPor, ...campos } = dados
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }

  const linhas = await executor
    .update(custoEvento)
    .set(alteracoes)
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.id, id)))
    .returning({ id: custoEvento.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(custoEvento)
    .where(and(eq(custoEvento.organizacaoId, organizacaoId), eq(custoEvento.id, id)))
    .returning({ id: custoEvento.id })
  return linhas.length > 0
}

export async function gravarOrdem(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
  ids: string[],
  atualizadoPor: string,
): Promise<void> {
  for (const [posicao, id] of ids.entries()) {
    await executor
      .update(custoEvento)
      .set({ ordem: posicao, atualizadoPor })
      .where(
        and(
          eq(custoEvento.organizacaoId, organizacaoId),
          eq(custoEvento.eventoId, eventoId),
          eq(custoEvento.id, id),
        ),
      )
  }
}

export async function contarIdsDoEvento(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return 0
  const linhas = await executor
    .select({ total: sql<number>`count(*)::int` })
    .from(custoEvento)
    .where(
      and(
        eq(custoEvento.organizacaoId, organizacaoId),
        eq(custoEvento.eventoId, eventoId),
        inArray(custoEvento.id, ids),
      ),
    )
  return linhas[0]?.total ?? 0
}
