import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

/** Quem é dono passa a gestor, se houver outro dono. */
export function POST() {
  return responder(async () => {
    await servico.deixarDeSerDono()
    return { ok: true }
  })
}
