/**
 * Conexão com o Postgres.
 *
 * Driver `pg` (node-postgres) e não `@neondatabase/serverless`: o mesmo código
 * fala com o Postgres do docker-compose em desenvolvimento e com o pooler do
 * Neon em produção, sem branch. Em troca, toda rota que toca o banco precisa
 * declarar `export const runtime = 'nodejs'` — nunca Edge.
 *
 * O pool é guardado em globalThis porque o hot reload do Next recria o módulo a
 * cada salvamento, e sem isso a máquina acumula conexões até o Postgres recusar.
 */
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const urlBanco = process.env.DATABASE_URL

if (!urlBanco) {
  throw new Error(
    'DATABASE_URL não definida. Copie .env.example para .env.local e suba o banco com `npm run docker:up`.',
  )
}

/**
 * `max` baixo de propósito: em serverless cada instância abre o seu pool, e o
 * limite real é o do pooler do Neon, não o desta função.
 */
function criarPool(): Pool {
  return new Pool({
    connectionString: urlBanco,
    max: Number(process.env.DB_POOL_MAX ?? 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: 'camarim',
  })
}

const cacheGlobal = globalThis as unknown as { __poolCamarim?: Pool }

export const pool: Pool = cacheGlobal.__poolCamarim ?? criarPool()

if (process.env.NODE_ENV !== 'production') {
  cacheGlobal.__poolCamarim = pool
}

/**
 * `casing: 'snake_case'` mapeia a chave camelCase do TypeScript para a coluna
 * snake_case do banco. As colunas com nome explícito no schema continuam
 * valendo — o mapeamento só entra onde não há nome declarado.
 */
export const db = drizzle(pool, { schema, casing: 'snake_case' })

export { schema }
