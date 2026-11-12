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
 * Quem está agindo. O `ContextoOrg` de `lib/tenant.ts` já tem esta forma, então
 * o service passa o contexto inteiro: `comOrg(contexto, ...)`.
 */
export interface Escopo {
  organizacaoId: string
  usuarioId: string
}

/**
 * Abre a transação com o contexto da organização. É o único caminho pelo qual
 * um service chega ao banco.
 *
 *   const linhas = await comOrg(contexto, (tx) =>
 *     repositorio.listar(contexto.organizacaoId, tx),
 *   )
 *
 * Seta duas variáveis, as duas locais à transação:
 *  - `app.organizacao_id`, que o RLS compara;
 *  - `app.usuario_id`, que o gatilho do registro de atividade grava como autor
 *    (src/db/sql/auditoria.sql).
 *
 * Aceita só o id da organização para quem não tem pessoa por trás — script,
 * seed, teste e a leitura do perfil em `getContextoOrg`. A escrita feita assim
 * entra no registro sem autor, como "Sistema". Service de tela passa o
 * contexto, senão a mudança de alguém aparece como se ninguém a tivesse feito.
 */
export async function comOrg<T>(
  escopo: string | Escopo,
  executar: (tx: Transacao) => Promise<T>,
): Promise<T> {
  const organizacaoId = garantirUuid(typeof escopo === 'string' ? escopo : escopo.organizacaoId)
  const usuarioId =
    typeof escopo === 'string' ? '' : garantirUuid(escopo.usuarioId, 'usuarioId')
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('app.organizacao_id', ${organizacaoId}, true), set_config('app.usuario_id', ${usuarioId}, true)`,
    )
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
