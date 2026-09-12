/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { evento, local } from '@/db/schema'
import type { LocalVisivel } from '../types'

/*
 * Quantos eventos acontecem neste local.
 *
 * Leitura de contagem para integridade referencial, exatamente como categorias
 * e pessoas já fazem — é a refinação consciente da regra 2 documentada na
 * seção 4 do CLAUDE.md. Nenhum repository de outro módulo é importado, e a
 * alternativa (service chamando service) abriria ciclo entre locais e eventos.
 */
const contagemDeUso = sql<number>`(
  select count(*) from ${evento} where ${evento.localId} = ${local.id}
)::int`

const colunas = {
  id: local.id,
  nome: local.nome,
  endereco: local.endereco,
  capacidade: local.capacidade,
  observacoes: local.observacoes,
  ordem: local.ordem,
  ativo: local.ativo,
  emUso: contagemDeUso,
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: { incluirInativos?: boolean | undefined } = {},
): Promise<LocalVisivel[]> {
  const condicoes = [eq(local.organizacaoId, organizacaoId)]
  if (!filtro.incluirInativos) condicoes.push(eq(local.ativo, true))

  return executor
    .select(colunas)
    .from(local)
    .where(and(...condicoes))
    .orderBy(asc(local.ordem), asc(local.nome))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<LocalVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(local)
    .where(and(eq(local.organizacaoId, organizacaoId), eq(local.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

export async function proximaOrdem(organizacaoId: string, executor: Executor): Promise<number> {
  const linhas = await executor
    .select({ maior: sql<number>`coalesce(max(${local.ordem}), -1)::int` })
    .from(local)
    .where(eq(local.organizacaoId, organizacaoId))
  return (linhas[0]?.maior ?? -1) + 1
}

export interface DadosLocal {
  nome: string
  endereco: string | null
  capacidade: number | null
  observacoes: string | null
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: DadosLocal & { ordem: number; criadoPor: string },
): Promise<string> {
  const linhas = await executor
    .insert(local)
    .values({
      organizacaoId,
      nome: dados.nome,
      endereco: dados.endereco,
      capacidade: dados.capacidade,
      observacoes: dados.observacoes,
      ordem: dados.ordem,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: local.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de local não devolveu id')
  return criado.id
}

export interface AlteracoesLocal {
  nome?: string
  endereco?: string | null
  capacidade?: number | null
  observacoes?: string | null
  ativo?: boolean
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: AlteracoesLocal & { atualizadoPor: string },
): Promise<boolean> {
  const { atualizadoPor, ...campos } = dados
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }

  const linhas = await executor
    .update(local)
    .set(alteracoes)
    .where(and(eq(local.organizacaoId, organizacaoId), eq(local.id, id)))
    .returning({ id: local.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(local)
    .where(and(eq(local.organizacaoId, organizacaoId), eq(local.id, id)))
    .returning({ id: local.id })
  return linhas.length > 0
}
