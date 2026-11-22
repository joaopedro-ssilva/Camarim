/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 *
 * O saldo vem da função `saldos_de_estoque()` (db/sql/acesso.sql), e não de um
 * `sum` aqui: o membro restrito enxerga só os movimentos dos eventos dele, e a
 * soma do que ele vê daria um saldo errado.
 */
import { and, asc, desc, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { evento, itemEstoque, movimentoEstoque, user } from '@/db/schema'
import type { GrupoDeItem, TipoDeMovimento, Unidade } from '../schema'
import type { ItemVisivel, MovimentoVisivel } from '../types'

const colunasDoItem = {
  id: itemEstoque.id,
  nome: itemEstoque.nome,
  grupo: itemEstoque.grupo,
  unidade: itemEstoque.unidade,
  custoReferenciaCentavos: itemEstoque.custoReferenciaCentavos,
  estoqueMinimo: itemEstoque.estoqueMinimo,
  ativo: itemEstoque.ativo,
  saldo: sql<number>`coalesce(saldos.saldo, 0)::int`,
  ultimoDia: sql<string | null>`saldos.ultimo_dia::text`,
}

const comSaldos = sql`public.saldos_de_estoque() as saldos`

type LinhaDoItem = Omit<ItemVisivel, 'grupo' | 'unidade'> & { grupo: string; unidade: string }

function paraVisivel(linha: LinhaDoItem): ItemVisivel {
  // Os CHECKs do banco garantem o conjunto; o cast só devolve o tipo estreito.
  return { ...linha, grupo: linha.grupo as GrupoDeItem, unidade: linha.unidade as Unidade }
}

export async function listarItens(
  organizacaoId: string,
  executor: Executor,
  filtro: { incluirInativos?: boolean } = {},
): Promise<ItemVisivel[]> {
  const condicoes = [eq(itemEstoque.organizacaoId, organizacaoId)]
  if (!filtro.incluirInativos) condicoes.push(eq(itemEstoque.ativo, true))
  const linhas = await executor
    .select(colunasDoItem)
    .from(itemEstoque)
    .leftJoin(comSaldos, sql`saldos.item_id = ${itemEstoque.id}`)
    .where(and(...condicoes))
    .orderBy(asc(itemEstoque.grupo), asc(sql`lower(${itemEstoque.nome})`))
  return linhas.map(paraVisivel)
}

export async function itemPorId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<ItemVisivel | null> {
  const linhas = await executor
    .select(colunasDoItem)
    .from(itemEstoque)
    .leftJoin(comSaldos, sql`saldos.item_id = ${itemEstoque.id}`)
    .where(and(eq(itemEstoque.organizacaoId, organizacaoId), eq(itemEstoque.id, id)))
    .limit(1)
  const linha = linhas[0]
  return linha ? paraVisivel(linha) : null
}

export async function itensPorIds(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
): Promise<ItemVisivel[]> {
  if (ids.length === 0) return []
  const linhas = await executor
    .select(colunasDoItem)
    .from(itemEstoque)
    .leftJoin(comSaldos, sql`saldos.item_id = ${itemEstoque.id}`)
    .where(and(eq(itemEstoque.organizacaoId, organizacaoId), inArray(itemEstoque.id, ids)))
  return linhas.map(paraVisivel)
}

export async function inserirItem(
  organizacaoId: string,
  executor: Executor,
  dados: {
    nome: string
    grupo: GrupoDeItem
    unidade: Unidade
    custoReferenciaCentavos: number | null
    estoqueMinimo: number | null
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(itemEstoque)
    .values({ organizacaoId, ...dados, atualizadoPor: dados.criadoPor })
    .returning({ id: itemEstoque.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de item de estoque não devolveu id')
  return criado.id
}

export async function atualizarItem(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    nome?: string
    grupo?: GrupoDeItem
    unidade?: Unidade
    custoReferenciaCentavos?: number | null
    estoqueMinimo?: number | null
    ativo?: boolean
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(itemEstoque)
    .set(dados)
    .where(and(eq(itemEstoque.organizacaoId, organizacaoId), eq(itemEstoque.id, id)))
    .returning({ id: itemEstoque.id })
  return linhas.length > 0
}

export async function excluirItem(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<void> {
  await executor
    .delete(itemEstoque)
    .where(and(eq(itemEstoque.organizacaoId, organizacaoId), eq(itemEstoque.id, id)))
}

export async function contarMovimentos(
  organizacaoId: string,
  executor: Executor,
  itemId: string,
): Promise<number> {
  const linhas = await executor
    .select({ total: sql<number>`count(*)::int` })
    .from(movimentoEstoque)
    .where(and(eq(movimentoEstoque.organizacaoId, organizacaoId), eq(movimentoEstoque.itemId, itemId)))
  return linhas[0]?.total ?? 0
}

/**
 * Trava os itens até o fim da transação, em ordem (sem deadlock). Lock consultivo
 * e não `select for update` porque o editor restrito não tem UPDATE em
 * `item_estoque`. É o que impede dois celulares de tirar a mesma garrafa.
 */
export async function travarItens(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
): Promise<void> {
  for (const id of [...ids].sort()) {
    await executor.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`estoque:${organizacaoId}:${id}`}, 0))`,
    )
  }
}

export async function inserirMovimento(
  organizacaoId: string,
  executor: Executor,
  dados: {
    itemId: string
    tipo: TipoDeMovimento
    quantidade: number
    eventoId: string | null
    dia: string
    observacao: string | null
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(movimentoEstoque)
    .values({ organizacaoId, ...dados, atualizadoPor: dados.criadoPor })
    .returning({ id: movimentoEstoque.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de movimento não devolveu id')
  return criado.id
}

export async function atualizarQuantidade(
  organizacaoId: string,
  executor: Executor,
  id: string,
  quantidade: number,
  atualizadoPor: string,
): Promise<void> {
  await executor
    .update(movimentoEstoque)
    .set({ quantidade, atualizadoPor })
    .where(and(eq(movimentoEstoque.organizacaoId, organizacaoId), eq(movimentoEstoque.id, id)))
}

export async function excluirMovimento(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<void> {
  await executor
    .delete(movimentoEstoque)
    .where(and(eq(movimentoEstoque.organizacaoId, organizacaoId), eq(movimentoEstoque.id, id)))
}

export async function movimentoPorId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<{ id: string; itemId: string; quantidade: number } | null> {
  const linhas = await executor
    .select({
      id: movimentoEstoque.id,
      itemId: movimentoEstoque.itemId,
      quantidade: movimentoEstoque.quantidade,
    })
    .from(movimentoEstoque)
    .where(and(eq(movimentoEstoque.organizacaoId, organizacaoId), eq(movimentoEstoque.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

export async function movimentosDoItem(
  organizacaoId: string,
  executor: Executor,
  itemId: string,
  limite = 200,
): Promise<MovimentoVisivel[]> {
  const linhas = await executor
    .select({
      id: movimentoEstoque.id,
      itemId: movimentoEstoque.itemId,
      tipo: movimentoEstoque.tipo,
      quantidade: movimentoEstoque.quantidade,
      dia: movimentoEstoque.dia,
      observacao: movimentoEstoque.observacao,
      eventoId: movimentoEstoque.eventoId,
      eventoNome: evento.nome,
      autorNome: user.name,
    })
    .from(movimentoEstoque)
    .leftJoin(evento, eq(evento.id, movimentoEstoque.eventoId))
    .leftJoin(user, eq(user.id, movimentoEstoque.criadoPor))
    .where(and(eq(movimentoEstoque.organizacaoId, organizacaoId), eq(movimentoEstoque.itemId, itemId)))
    .orderBy(desc(movimentoEstoque.dia), desc(movimentoEstoque.criadoEm))
    .limit(limite)
  return linhas.map((linha) => ({ ...linha, tipo: linha.tipo as TipoDeMovimento }))
}

/** O livro inteiro da organização, para a exportação. */
export async function todosOsMovimentos(
  organizacaoId: string,
  executor: Executor,
): Promise<MovimentoVisivel[]> {
  const linhas = await executor
    .select({
      id: movimentoEstoque.id,
      itemId: movimentoEstoque.itemId,
      tipo: movimentoEstoque.tipo,
      quantidade: movimentoEstoque.quantidade,
      dia: movimentoEstoque.dia,
      observacao: movimentoEstoque.observacao,
      eventoId: movimentoEstoque.eventoId,
      eventoNome: evento.nome,
      autorNome: user.name,
    })
    .from(movimentoEstoque)
    .leftJoin(evento, eq(evento.id, movimentoEstoque.eventoId))
    .leftJoin(user, eq(user.id, movimentoEstoque.criadoPor))
    .where(eq(movimentoEstoque.organizacaoId, organizacaoId))
    .orderBy(desc(movimentoEstoque.dia), desc(movimentoEstoque.criadoEm))
  return linhas.map((linha) => ({ ...linha, tipo: linha.tipo as TipoDeMovimento }))
}

/** As linhas `uso` e `sobra` de uma festa. */
export async function movimentosDaFolha(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<Array<{ id: string; itemId: string; tipo: 'uso' | 'sobra'; quantidade: number }>> {
  const linhas = await executor
    .select({
      id: movimentoEstoque.id,
      itemId: movimentoEstoque.itemId,
      tipo: movimentoEstoque.tipo,
      quantidade: movimentoEstoque.quantidade,
    })
    .from(movimentoEstoque)
    .where(
      and(
        eq(movimentoEstoque.organizacaoId, organizacaoId),
        eq(movimentoEstoque.eventoId, eventoId),
        isNotNull(movimentoEstoque.eventoId),
      ),
    )
  return linhas.map((linha) => ({ ...linha, tipo: linha.tipo as 'uso' | 'sobra' }))
}
