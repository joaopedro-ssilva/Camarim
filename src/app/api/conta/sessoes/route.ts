import { responder } from '@/lib/api'
import { encerrarOutrasSessoes, minhasSessoes } from '@/lib/sessoes'

export const runtime = 'nodejs'

/** Os aparelhos da própria pessoa, sem token nem IP. */
export function GET() {
  return responder(() => minhasSessoes())
}

/** Sair de todos os outros aparelhos. */
export function DELETE() {
  return responder(async () => {
    await encerrarOutrasSessoes()
    return { ok: true }
  })
}
