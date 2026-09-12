import { lerCorpo, responder } from '@/lib/api'
import { reordenarCanais } from '@/modules/canais/schema'
import * as servico from '@/modules/canais/service/canal.service'

export const runtime = 'nodejs'

export function PUT(requisicao: Request) {
  return responder(async () => {
    await servico.reordenar(await lerCorpo(requisicao, reordenarCanais))
    return { ok: true }
  })
}
