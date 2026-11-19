import { sql } from 'drizzle-orm'
import { db } from '@/db'

/**
 * Apaga o que o Better Auth deixa para trás: sessão expirada, código de
 * verificação vencido e contagem de tentativas antiga (a chave dela tem o IP).
 *
 * Sem isto, essas tabelas só crescem, e a política de privacidade promete que a
 * contagem de tentativas e a sessão vivem "enquanto servem à segurança" — uma
 * promessa que precisa de alguém apagando.
 *
 * Roda no gancho de login (lib/auth.ts), como a limpeza do registro de acesso:
 * vale igual na Vercel e na VPS sem agendador. Cada exclusão anda por índice ou
 * por tabela pequena. Falha aqui não impede a entrada.
 */
export async function limparExpirados(): Promise<void> {
  try {
    await db.execute(sql`delete from session where expires_at < now()`)
    await db.execute(sql`delete from verification where expires_at < now()`)
    // last_request é milissegundos desde 1970. Um dia passa longe de qualquer janela do limite.
    await db.execute(sql`
      delete from rate_limit
      where last_request < (extract(epoch from now() - interval '1 day') * 1000)::bigint
    `)
  } catch (erro) {
    console.error('não foi possível limpar sessões e tentativas expiradas', erro)
  }
}
