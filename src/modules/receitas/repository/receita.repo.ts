/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { categoria, evento, receitaEvento } from '@/db/schema'
import type {
  ContaAReceber,
  ReceitaPorCanal,
  ReceitaPorCategoria,
  ReceitaVisivel,
} from '../types'

const colunas = {
  id: receitaEvento.id,
  eventoId: receitaEvento.eventoId,
  categoriaId: receitaEvento.categoriaId,
  categoriaNome: categoria.nome,
  categoriaCor: categoria.cor,
  descricao: receitaEvento.descricao,
  comprador: receitaEvento.comprador,
  observacoes: receitaEvento.observacoes,
  canalId: receitaEvento.canalId,
  // Vem da CATEGORIA, não da linha: a marca mudou de lugar para não ter de
  // ser repetida em todo lançamento. O join com categoria já existia.
  ehBilheteria: categoria.ehBilheteria,
  valorPrevistoCentavos: receitaEvento.valorPrevistoCentavos,
  valorRealizadoCentavos: receitaEvento.valorRealizadoCentavos,
  recebeEm: receitaEvento.recebeEm,
  recebidoEm: receitaEvento.recebidoEm,
  ordem: receitaEvento.ordem,
}

export async function listarDoEvento(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<ReceitaVisivel[]> {
  return executor
    .select(colunas)
    .from(receitaEvento)
    .innerJoin(categoria, eq(categoria.id, receitaEvento.categoriaId))
    .where(
      and(eq(receitaEvento.organizacaoId, organizacaoId), eq(receitaEvento.eventoId, eventoId)),
    )
    .orderBy(asc(receitaEvento.ordem), asc(receitaEvento.id))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<ReceitaVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(receitaEvento)
    .innerJoin(categoria, eq(categoria.id, receitaEvento.categoriaId))
    .where(and(eq(receitaEvento.organizacaoId, organizacaoId), eq(receitaEvento.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

/**
 * A fila "A receber": tem prazo, não caiu, e a festa valeu. Evento cancelado e
 * arquivado ficam fora, como em Contas a pagar.
 */
export async function aReceber(
  organizacaoId: string,
  executor: Executor,
): Promise<ContaAReceber[]> {
  const linhas = await executor
    .select({ ...colunas, eventoNome: evento.nome, eventoCor: evento.cor })
    .from(receitaEvento)
    .innerJoin(evento, eq(evento.id, receitaEvento.eventoId))
    .innerJoin(categoria, eq(categoria.id, receitaEvento.categoriaId))
    .where(
      and(
        eq(receitaEvento.organizacaoId, organizacaoId),
        isNotNull(receitaEvento.recebeEm),
        isNull(receitaEvento.recebidoEm),
        isNull(evento.arquivadoEm),
        sql`${evento.status} <> 'cancelado'`,
      ),
    )
    .orderBy(asc(receitaEvento.recebeEm), asc(evento.dataInicio))

  return linhas.flatMap((linha) =>
    linha.recebeEm ? [{ ...linha, recebeEm: linha.recebeEm }] : [],
  )
}

export async function proximaOrdem(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<number> {
  const linhas = await executor
    .select({ maior: sql<number>`coalesce(max(${receitaEvento.ordem}), -1)::int` })
    .from(receitaEvento)
    .where(
      and(eq(receitaEvento.organizacaoId, organizacaoId), eq(receitaEvento.eventoId, eventoId)),
    )
  return (linhas[0]?.maior ?? -1) + 1
}

export interface DadosReceita {
  eventoId: string
  categoriaId: string
  descricao: string
  comprador?: string | null
  observacoes?: string | null
  canalId?: string | null
  valorPrevistoCentavos: number
  valorRealizadoCentavos?: number | null
  recebeEm?: string | null
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: DadosReceita & { ordem: number; criadoPor: string },
): Promise<string> {
  const linhas = await executor
    .insert(receitaEvento)
    .values({
      organizacaoId,
      eventoId: dados.eventoId,
      categoriaId: dados.categoriaId,
      descricao: dados.descricao,
      comprador: dados.comprador ?? null,
      observacoes: dados.observacoes ?? null,
      canalId: dados.canalId ?? null,
      valorPrevistoCentavos: dados.valorPrevistoCentavos,
      valorRealizadoCentavos: dados.valorRealizadoCentavos ?? null,
      recebeEm: dados.recebeEm ?? null,
      ordem: dados.ordem,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: receitaEvento.id })
  const criada = linhas[0]
  if (!criada) throw new Error('insert de receita não devolveu id')
  return criada.id
}

export interface AlteracoesReceita {
  categoriaId?: string
  descricao?: string
  comprador?: string | null
  observacoes?: string | null
  canalId?: string | null
  valorPrevistoCentavos?: number
  valorRealizadoCentavos?: number | null
  recebeEm?: string | null
  recebidoEm?: string | null
  ordem?: number
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: AlteracoesReceita & { atualizadoPor: string },
): Promise<boolean> {
  const { atualizadoPor, ...campos } = dados
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }

  const linhas = await executor
    .update(receitaEvento)
    .set(alteracoes)
    .where(and(eq(receitaEvento.organizacaoId, organizacaoId), eq(receitaEvento.id, id)))
    .returning({ id: receitaEvento.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(receitaEvento)
    .where(and(eq(receitaEvento.organizacaoId, organizacaoId), eq(receitaEvento.id, id)))
    .returning({ id: receitaEvento.id })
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
      .update(receitaEvento)
      .set({ ordem: posicao, atualizadoPor })
      .where(
        and(
          eq(receitaEvento.organizacaoId, organizacaoId),
          eq(receitaEvento.eventoId, eventoId),
          eq(receitaEvento.id, id),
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
    .from(receitaEvento)
    .where(
      and(
        eq(receitaEvento.organizacaoId, organizacaoId),
        eq(receitaEvento.eventoId, eventoId),
        inArray(receitaEvento.id, ids),
      ),
    )
  return linhas[0]?.total ?? 0
}

/** Receita prevista e realizada de cada evento: a base do custo percentual. */
export async function totaisDosEventos(
  organizacaoId: string,
  executor: Executor,
  eventoIds: string[],
): Promise<Map<string, { previsto: number; realizado: number }>> {
  const totais = new Map<string, { previsto: number; realizado: number }>()
  if (eventoIds.length === 0) return totais

  const linhas = await executor
    .select({
      eventoId: receitaEvento.eventoId,
      previsto: sql<string>`coalesce(sum(${receitaEvento.valorPrevistoCentavos}), 0)`,
      realizado: sql<string>`coalesce(sum(${receitaEvento.valorRealizadoCentavos}), 0)`,
    })
    .from(receitaEvento)
    .where(
      and(eq(receitaEvento.organizacaoId, organizacaoId), inArray(receitaEvento.eventoId, eventoIds)),
    )
    .groupBy(receitaEvento.eventoId)

  for (const linha of linhas) {
    totais.set(linha.eventoId, { previsto: Number(linha.previsto), realizado: Number(linha.realizado) })
  }
  return totais
}

/**
 * Recebido por canal de venda, dos eventos que começam no intervalo.
 *
 * Evento cancelado e arquivado ficam fora, como em toda agregação (a mesma
 * regra de `eventos/domain.entraNasAgregacoes`, repetida em SQL porque aqui a
 * soma é feita no banco).
 */
export async function recebidoPorCanal(
  organizacaoId: string,
  executor: Executor,
  intervalo: { inicio: Date; fim: Date },
): Promise<ReceitaPorCanal[]> {
  const linhas = await executor
    .select({
      canalId: receitaEvento.canalId,
      recebidoCentavos: sql<string>`coalesce(sum(${receitaEvento.valorRealizadoCentavos}), 0)`,
      lancamentos: sql<number>`count(${receitaEvento.valorRealizadoCentavos})::int`,
    })
    .from(receitaEvento)
    .innerJoin(evento, eq(evento.id, receitaEvento.eventoId))
    .where(
      and(
        eq(receitaEvento.organizacaoId, organizacaoId),
        isNotNull(receitaEvento.canalId),
        isNull(evento.arquivadoEm),
        sql`${evento.status} <> 'cancelado'`,
        gte(evento.dataInicio, intervalo.inicio),
        lt(evento.dataInicio, intervalo.fim),
      ),
    )
    .groupBy(receitaEvento.canalId)

  return linhas.flatMap((linha) =>
    linha.canalId
      ? [
          {
            canalId: linha.canalId,
            // sum de bigint chega como string do driver.
            recebidoCentavos: Number(linha.recebidoCentavos),
            lancamentos: linha.lancamentos,
          },
        ]
      : [],
  )
}

/**
 * Recebido por categoria, dos eventos que começam no intervalo. Mesmas regras
 * de agregação de `recebidoPorCanal`.
 */
export async function recebidoPorCategoria(
  organizacaoId: string,
  executor: Executor,
  intervalo: { inicio: Date; fim: Date },
): Promise<ReceitaPorCategoria[]> {
  const linhas = await executor
    .select({
      categoriaId: receitaEvento.categoriaId,
      recebidoCentavos: sql<string>`coalesce(sum(${receitaEvento.valorRealizadoCentavos}), 0)`,
    })
    .from(receitaEvento)
    .innerJoin(evento, eq(evento.id, receitaEvento.eventoId))
    .where(
      and(
        eq(receitaEvento.organizacaoId, organizacaoId),
        isNull(evento.arquivadoEm),
        sql`${evento.status} <> 'cancelado'`,
        gte(evento.dataInicio, intervalo.inicio),
        lt(evento.dataInicio, intervalo.fim),
      ),
    )
    .groupBy(receitaEvento.categoriaId)

  return linhas.map((linha) => ({
    categoriaId: linha.categoriaId,
    recebidoCentavos: Number(linha.recebidoCentavos),
  }))
}
