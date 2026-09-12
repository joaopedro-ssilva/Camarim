/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 */
import { and, asc, eq, ilike, or, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { custoEvento, pessoa } from '@/db/schema'
import type { TipoPessoa } from '../schema'
import type { PessoaParaSelecao, PessoaVisivel } from '../types'

const contagemDeUso = sql<number>`(
  select count(*) from ${custoEvento} where ${custoEvento.pessoaId} = ${pessoa.id}
)::int`

const colunas = {
  id: pessoa.id,
  nome: pessoa.nome,
  tipos: sql<TipoPessoa[]>`${pessoa.tipos}`,
  telefone: pessoa.telefone,
  email: pessoa.email,
  instagram: pessoa.instagram,
  valorPadraoCentavos: pessoa.valorPadraoCentavos,
  chavePix: pessoa.chavePix,
  observacoes: pessoa.observacoes,
  ativo: pessoa.ativo,
  emUso: contagemDeUso,
}

interface FiltroListagem {
  busca?: string | undefined
  tipo?: TipoPessoa | undefined
  incluirInativas?: boolean | undefined
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: FiltroListagem = {},
): Promise<PessoaVisivel[]> {
  const condicoes = [eq(pessoa.organizacaoId, organizacaoId)]
  if (!filtro.incluirInativas) condicoes.push(eq(pessoa.ativo, true))
  if (filtro.tipo) {
    // `@>` do Postgres: a coluna text[] contém o tipo procurado.
    condicoes.push(sql`${pessoa.tipos} @> array[${filtro.tipo}]::text[]`)
  }
  if (filtro.busca) {
    const termo = `%${filtro.busca}%`
    const busca = or(ilike(pessoa.nome, termo), ilike(pessoa.instagram, termo))
    if (busca) condicoes.push(busca)
  }

  return executor
    .select(colunas)
    .from(pessoa)
    .where(and(...condicoes))
    .orderBy(asc(pessoa.nome))
}

/** Lista enxuta para a seleção da grade de custos. Só quem está ativo. */
export async function paraSelecao(
  organizacaoId: string,
  executor: Executor,
): Promise<PessoaParaSelecao[]> {
  return executor
    .select({
      id: pessoa.id,
      nome: pessoa.nome,
      valorPadraoCentavos: pessoa.valorPadraoCentavos,
    })
    .from(pessoa)
    .where(and(eq(pessoa.organizacaoId, organizacaoId), eq(pessoa.ativo, true)))
    .orderBy(asc(pessoa.nome))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<PessoaVisivel | null> {
  const linhas = await executor
    .select(colunas)
    .from(pessoa)
    .where(and(eq(pessoa.organizacaoId, organizacaoId), eq(pessoa.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

export interface DadosPessoa {
  nome: string
  tipos: TipoPessoa[]
  telefone: string | null
  email: string | null
  instagram: string | null
  valorPadraoCentavos: number | null
  chavePix: string | null
  observacoes: string | null
  ativo?: boolean
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: DadosPessoa & { criadoPor: string },
): Promise<string> {
  const linhas = await executor
    .insert(pessoa)
    .values({
      organizacaoId,
      nome: dados.nome,
      tipos: dados.tipos,
      telefone: dados.telefone,
      email: dados.email,
      instagram: dados.instagram,
      valorPadraoCentavos: dados.valorPadraoCentavos,
      chavePix: dados.chavePix,
      observacoes: dados.observacoes,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: pessoa.id })
  const criada = linhas[0]
  if (!criada) throw new Error('insert de pessoa não devolveu id')
  return criada.id
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: Partial<DadosPessoa> & { atualizadoPor: string },
): Promise<boolean> {
  const { atualizadoPor, ...campos } = dados
  // Só entra no SET o que veio explicitamente: um PATCH de uma coluna não pode
  // zerar as outras nove.
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }

  const linhas = await executor
    .update(pessoa)
    .set(alteracoes)
    .where(and(eq(pessoa.organizacaoId, organizacaoId), eq(pessoa.id, id)))
    .returning({ id: pessoa.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(pessoa)
    .where(and(eq(pessoa.organizacaoId, organizacaoId), eq(pessoa.id, id)))
    .returning({ id: pessoa.id })
  return linhas.length > 0
}
