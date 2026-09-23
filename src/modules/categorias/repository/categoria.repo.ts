/**
 * Único lugar do módulo que fala Drizzle.
 *
 * Regra inviolável nº 3: toda função recebe `organizacaoId` como primeiro
 * argumento, obrigatório e tipado, e toda query filtra por ele. O RLS é rede de
 * proteção, não substituto — se este `where` sumir, o teste de isolamento em
 * src/test/integracao quebra o CI.
 *
 * Sobre ler `custo_evento` e `receita_evento` aqui: é contagem de integridade
 * referencial, para saber se a categoria pode ser excluída. Nenhuma linha de
 * outro domínio é escrita a partir daqui, e nenhum repository de outro módulo é
 * importado (a regra nº 2 segue valendo, inclusive no lint). Ver DESAFIOS.md.
 */
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { categoria, custoEvento, receitaEvento } from '@/db/schema'
import type { CategoriaVisivel } from '../types'
import type { NaturezaCategoria, UsoCategoria } from '../schema'

interface FiltroListagem {
  natureza?: NaturezaCategoria | undefined
  incluirInativas?: boolean | undefined
}

const contagemDeUso = sql<number>`(
  (select count(*) from ${custoEvento} where ${custoEvento.categoriaId} = ${categoria.id})
  + (select count(*) from ${receitaEvento} where ${receitaEvento.categoriaId} = ${categoria.id})
)::int`

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: FiltroListagem = {},
): Promise<CategoriaVisivel[]> {
  const condicoes = [eq(categoria.organizacaoId, organizacaoId)]
  if (filtro.natureza) condicoes.push(eq(categoria.natureza, filtro.natureza))
  if (!filtro.incluirInativas) condicoes.push(eq(categoria.ativo, true))

  return executor
    .select({
      id: categoria.id,
      nome: categoria.nome,
      natureza: categoria.natureza,
      cor: categoria.cor,
      ehBilheteria: categoria.ehBilheteria,
      uso: sql<UsoCategoria>`${categoria.uso}`,
      ordem: categoria.ordem,
      ativo: categoria.ativo,
      emUso: contagemDeUso,
    })
    .from(categoria)
    .where(and(...condicoes))
    .orderBy(asc(categoria.natureza), asc(categoria.ordem), asc(categoria.nome))
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<CategoriaVisivel | null> {
  const linhas = await executor
    .select({
      id: categoria.id,
      nome: categoria.nome,
      natureza: categoria.natureza,
      cor: categoria.cor,
      ehBilheteria: categoria.ehBilheteria,
      uso: sql<UsoCategoria>`${categoria.uso}`,
      ordem: categoria.ordem,
      ativo: categoria.ativo,
      emUso: contagemDeUso,
    })
    .from(categoria)
    .where(and(eq(categoria.organizacaoId, organizacaoId), eq(categoria.id, id)))
    .limit(1)
  return linhas[0] ?? null
}

/** Próxima posição na ordenação manual da natureza informada. */
export async function proximaOrdem(
  organizacaoId: string,
  executor: Executor,
  natureza: NaturezaCategoria,
): Promise<number> {
  const linhas = await executor
    .select({ maior: sql<number>`coalesce(max(${categoria.ordem}), -1)::int` })
    .from(categoria)
    .where(and(eq(categoria.organizacaoId, organizacaoId), eq(categoria.natureza, natureza)))
  return (linhas[0]?.maior ?? -1) + 1
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: {
    nome: string
    natureza: NaturezaCategoria
    cor?: string | null
    ehBilheteria?: boolean
    uso?: UsoCategoria
    ordem: number
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(categoria)
    .values({
      organizacaoId,
      nome: dados.nome,
      natureza: dados.natureza,
      cor: dados.cor ?? null,
      ehBilheteria: dados.ehBilheteria ?? false,
      uso: dados.uso ?? 'evento',
      ordem: dados.ordem,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: categoria.id })
  const criada = linhas[0]
  if (!criada) throw new Error('insert de categoria não devolveu id')
  return criada.id
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    nome?: string | undefined
    cor?: string | null | undefined
    ehBilheteria?: boolean | undefined
    uso?: UsoCategoria | undefined
    ativo?: boolean | undefined
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(categoria)
    .set({
      ...(dados.nome !== undefined && { nome: dados.nome }),
      ...(dados.cor !== undefined && { cor: dados.cor }),
      ...(dados.ehBilheteria !== undefined && { ehBilheteria: dados.ehBilheteria }),
      ...(dados.uso !== undefined && { uso: dados.uso }),
      ...(dados.ativo !== undefined && { ativo: dados.ativo }),
      atualizadoPor: dados.atualizadoPor,
    })
    .where(and(eq(categoria.organizacaoId, organizacaoId), eq(categoria.id, id)))
    .returning({ id: categoria.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(categoria)
    .where(and(eq(categoria.organizacaoId, organizacaoId), eq(categoria.id, id)))
    .returning({ id: categoria.id })
  return linhas.length > 0
}

/**
 * Grava a ordem inteira de uma vez. Um UPDATE por linha dentro da mesma
 * transação: a lista de categorias de uma produtora tem dezenas de itens, não
 * milhares, e SQL de CASE gigante aqui só complicaria a leitura.
 */
export async function gravarOrdem(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
  atualizadoPor: string,
): Promise<void> {
  for (const [posicao, id] of ids.entries()) {
    await executor
      .update(categoria)
      .set({ ordem: posicao, atualizadoPor })
      .where(and(eq(categoria.organizacaoId, organizacaoId), eq(categoria.id, id)))
  }
}

/** Confere que todos os ids pertencem à organização e à natureza informada. */
export async function idsValidos(
  organizacaoId: string,
  executor: Executor,
  ids: string[],
  natureza: NaturezaCategoria,
): Promise<number> {
  if (ids.length === 0) return 0
  const linhas = await executor
    .select({ total: sql<number>`count(*)::int` })
    .from(categoria)
    .where(
      and(
        eq(categoria.organizacaoId, organizacaoId),
        eq(categoria.natureza, natureza),
        inArray(categoria.id, ids),
      ),
    )
  return linhas[0]?.total ?? 0
}
