/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { categoria, custoEvento, evento, pessoa } from '@/db/schema'
import { bpsDePercentual, percentualDeBps } from '@/lib/money'
import type { FormaPagamento, StatusPagamento, TipoValorCusto } from '../schema'
import type { CustoVisivel, PendenciaVisivel } from '../types'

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
  percentual: custoEvento.percentual,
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
  percentual: string
  valorRealizadoCentavos: number | null
  statusPagamento: StatusPagamento
  dataVencimento: string | null
  dataPagamento: string | null
  valorPagoCentavos: number | null
  formaPagamento: string | null
  comprovanteNome: string | null
  ordem: number
}

function paraVisivel(linha: LinhaCrua): CustoVisivel {
  const { percentual, formaPagamento, ...resto } = linha
  return {
    ...resto,
    // O CHECK do banco garante o conjunto; o cast só devolve o tipo estreito.
    formaPagamento: formaPagamento as FormaPagamento | null,
    percentualBps: bpsDePercentual(percentual),
  }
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
  return linhas.map(paraVisivel)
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
  return linha ? paraVisivel(linha) : null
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

  return linhas.map((linha) => {
    const visivel = paraVisivel(linha)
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
      percentual: percentualDeBps(dados.percentualBps),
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
  valorPagoCentavos?: number | null
  formaPagamento?: FormaPagamento | null
  comprovanteNome?: string | null
  ordem?: number
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: AlteracoesCusto & { atualizadoPor: string },
): Promise<boolean> {
  const { percentualBps, atualizadoPor, ...campos } = dados
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }
  if (percentualBps !== undefined) {
    alteracoes.percentual = percentualDeBps(percentualBps)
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
