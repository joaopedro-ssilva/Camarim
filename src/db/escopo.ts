/**
 * Escopo de organização no banco — a segunda camada de defesa do multi-tenant.
 *
 * Como funciona: toda leitura e escrita de dado de organização roda dentro de
 * uma transação que começa setando `app.organizacao_id`. As policies de RLS
 * (src/db/sql/rls.sql) comparam a coluna `organizacao_id` com essa variável.
 * Se um repository esquecer o `where`, o banco devolve zero linha em vez de
 * devolver dado alheio.
 *
 * `set_config(..., true)` é local à transação. Isso importa muito com pool de
 * conexão: sem o `true`, a variável sobreviveria à devolução da conexão ao pool
 * e o próximo request de outra organização herdaria o contexto errado.
 *
 * A camada 1 continua sendo o `where organizacao_id = ...` explícito em todo
 * repository. RLS é a rede, não o trapézio.
 */
import { sql } from 'drizzle-orm'
import type { ExtractTablesWithRelations } from 'drizzle-orm'
import type { NodePgDatabase, NodePgQueryResultHKT } from 'drizzle-orm/node-postgres'
import type { PgTransaction } from 'drizzle-orm/pg-core'
import { db } from './index'
import type * as schema from './schema'

export type Banco = NodePgDatabase<typeof schema>

export type Transacao = PgTransaction<
  NodePgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>

/** O que todo repository recebe para executar suas queries. */
export type Executor = Banco | Transacao

const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function garantirUuid(valor: string, campo = 'organizacaoId'): string {
  if (!PADRAO_UUID.test(valor)) {
    throw new Error(`${campo} inválido`)
  }
  return valor
}

/**
 * Abre a transação com o contexto da organização. É o único caminho pelo qual
 * um service chega ao banco.
 *
 *   const linhas = await comOrg(ctx.organizacaoId, (tx) =>
 *     repositorio.listar(ctx.organizacaoId, tx),
 *   )
 */
export async function comOrg<T>(
  organizacaoId: string,
  executar: (tx: Transacao) => Promise<T>,
): Promise<T> {
  garantirUuid(organizacaoId)
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.organizacao_id', ${organizacaoId}, true)`)
    return executar(tx)
  })
}

/**
 * Escapatória consciente, para os poucos casos que precisam rodar fora do
 * escopo de uma organização: autenticação, convites e migração. Não use isto
 * dentro de módulo de domínio — o lint não vai te salvar aqui, só a revisão.
 */
export async function semEscopo<T>(executar: (banco: Banco) => Promise<T>): Promise<T> {
  return executar(db)
}
