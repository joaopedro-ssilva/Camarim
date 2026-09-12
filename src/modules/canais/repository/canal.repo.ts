/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { canalPost, postPlanejado } from '@/db/schema'
import type { CanalVisivel } from '../types'

const contagemDeUso = sql<number>`(
  select count(*) from ${postPlanejado} where ${postPlanejado.canalId} = ${canalPost.id}
)::int`

const colunas = {
  id: canalPost.id,
  nome: canalPost.nome,
  instagram: canalPost.instagram,
  telefone: canalPost.telefone,
  ordem: canalPost.ordem,
  ativo: canalPost.ativo,
  emUso: contagemDeUso,
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: { incluirInativos?: boolean | undefined } = {},
): Promise<CanalVisivel[]> {
  const condicoes = [eq(canalPost.organizacaoId, organizacaoId)]
  if (!filtro.incluirInativos) condicoes.push(eq(canalPost.ativo, true))

  return executor
    .select(colunas)
    .from(canalPost)
    .where(and(...condicoes))
    .orderBy(asc(canalPost.ordem), asc(canalPost.nome))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<CanalVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(canalPost)
    .where(and(eq(canalPost.organizacaoId, organizacaoId), eq(canalPost.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

export async function proximaOrdem(organizacaoId: string, executor: Executor): Promise<number> {
  const linhas = await executor
    .select({ maior: sql<number>`coalesce(max(${canalPost.ordem}), -1)::int` })
    .from(canalPost)
    .where(eq(canalPost.organizacaoId, organizacaoId))
  return (linhas[0]?.maior ?? -1) + 1
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: {
    nome: string
    instagram: string | null
    telefone: string | null
    ordem: number
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(canalPost)
    .values({
      organizacaoId,
      nome: dados.nome,
      instagram: dados.instagram,
      telefone: dados.telefone,
      ordem: dados.ordem,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: canalPost.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de canal não devolveu id')
  return criado.id
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    nome?: string | undefined
    instagram?: string | null | undefined
    telefone?: string | null | undefined
    ativo?: boolean | undefined
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(canalPost)
    .set({
      ...(dados.nome !== undefined && { nome: dados.nome }),
      ...(dados.instagram !== undefined && { instagram: dados.instagram }),
      ...(dados.telefone !== undefined && { telefone: dados.telefone }),
      ...(dados.ativo !== undefined && { ativo: dados.ativo }),
      atualizadoPor: dados.atualizadoPor,
    })
    .where(and(eq(canalPost.organizacaoId, organizacaoId), eq(canalPost.id, id)))
    .returning({ id: canalPost.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(canalPost)
    .where(and(eq(canalPost.organizacaoId, organizacaoId), eq(canalPost.id, id)))
    .returning({ id: canalPost.id })
  return linhas.length > 0
}

export async function gravarOrdem(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
  atualizadoPor: string,
): Promise<void> {
  for (const [posicao, id] of ids.entries()) {
    await executor
      .update(canalPost)
      .set({ ordem: posicao, atualizadoPor })
      .where(and(eq(canalPost.organizacaoId, organizacaoId), eq(canalPost.id, id)))
  }
}

export async function contarIds(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
): Promise<number> {
  if (ids.length === 0) return 0
  const linhas = await executor
    .select({ total: sql<number>`count(*)::int` })
    .from(canalPost)
    .where(and(eq(canalPost.organizacaoId, organizacaoId), inArray(canalPost.id, ids)))
  return linhas[0]?.total ?? 0
}
