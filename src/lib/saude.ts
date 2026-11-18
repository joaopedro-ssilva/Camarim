/**
 * O sistema está de pé? Resposta para o healthcheck do Docker e do Caddy
 * (docs/DEPLOY-VPS.md): o processo responde E o banco responde.
 *
 * `select 1` fora de escopo de organização, de propósito: não lê tabela
 * nenhuma, então não há o que o RLS proteger, e não exige sessão — quem pergunta
 * é o orquestrador, não uma pessoa.
 */
import { sql } from 'drizzle-orm'
import { semEscopo } from '@/db/escopo'

export async function bancoResponde(): Promise<boolean> {
  try {
    await semEscopo((banco) => banco.execute(sql`select 1`))
    return true
  } catch {
    return false
  }
}
