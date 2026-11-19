import { sql } from 'drizzle-orm'
import { db } from '@/db'

/**
 * Anota uma entrada no sistema e apaga o que passou de seis meses.
 *
 * Chamado pelo gancho `session.create.after` (lib/auth.ts): toda sessão nova é
 * um login. O prazo é o do Marco Civil, art. 15 — guardar POR seis meses, e não
 * mais que isso, porque o que passa do prazo deixa de ter base legal (LGPD,
 * art. 16). A limpeza mora aqui, e não num agendador, para valer igual na
 * Vercel e na VPS sem depender de cron: login é frequente e a exclusão anda
 * pelo índice de `criado_em`.
 *
 * Falhar aqui NÃO impede a entrada: quem paga por um registro perdido é o
 * provedor, e trancar a pessoa do lado de fora por isso seria pior. O erro vai
 * para o console (e para o Sentry, quando houver DSN).
 */
export async function registrarAcesso(entrada: {
  usuarioId: string
  ip: string | null | undefined
  navegador: string | null | undefined
}): Promise<void> {
  try {
    await db.execute(sql`
      insert into registro_de_acesso (usuario_id, email, ip, navegador)
      select id, email, ${entrada.ip ?? null}, ${entrada.navegador?.slice(0, 500) ?? null}
      from "user" where id = ${entrada.usuarioId}::uuid
    `)
    await db.execute(sql`
      delete from registro_de_acesso where criado_em < now() - interval '6 months'
    `)
  } catch (erro) {
    console.error('não foi possível gravar o registro de acesso', erro)
  }
}
