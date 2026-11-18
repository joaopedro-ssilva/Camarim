import { NextResponse } from 'next/server'
import { bancoResponde } from '@/lib/saude'

export const runtime = 'nodejs'
// Sempre ao vivo: um healthcheck em cache diria "de pé" com o banco caído.
export const dynamic = 'force-dynamic'

/** 200 com app e banco de pé; 503 se o banco não responde. Não expõe detalhe nenhum. */
export async function GET() {
  const banco = await bancoResponde()
  return NextResponse.json({ ok: banco }, { status: banco ? 200 : 503, headers: { 'cache-control': 'no-store' } })
}
