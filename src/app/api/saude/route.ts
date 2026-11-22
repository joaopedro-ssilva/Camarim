import { NextResponse } from 'next/server'
import { bancoResponde } from '@/lib/saude'

export const runtime = 'nodejs'
// Sempre ao vivo: um healthcheck em cache diria "de pé" com o banco caído.
export const dynamic = 'force-dynamic'

/**
 * 200 com app e banco de pé; 503 se o banco não responde.
 *
 * `versao` são os 7 primeiros caracteres do commit publicado: é como se prova que
 * o código novo está no ar antes de uma migration que REMOVE coluna, que quebraria
 * o código antigo. Na Vercel vem sozinho; fora dela, fica null.
 */
export async function GET() {
  const banco = await bancoResponde()
  const versao = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null
  return NextResponse.json(
    { ok: banco, versao },
    { status: banco ? 200 : 503, headers: { 'cache-control': 'no-store' } },
  )
}
