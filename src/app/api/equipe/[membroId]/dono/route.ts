import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ membroId: string }> }

/** Torna o membro dono, ao lado de quem já é. Só o dono. */
export function POST(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.tornarDono((await params).membroId)
    return { ok: true }
  })
}
