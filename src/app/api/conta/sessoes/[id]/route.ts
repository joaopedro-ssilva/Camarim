import { z } from 'zod'
import { responder } from '@/lib/api'
import { encerrarSessao } from '@/lib/sessoes'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await encerrarSessao(z.string().uuid().parse((await params).id))
    return { ok: true }
  })
}
