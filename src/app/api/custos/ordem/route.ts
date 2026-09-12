import { lerCorpo, responder } from '@/lib/api'
import { reordenarCustos } from '@/modules/custos/schema'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

export function PUT(requisicao: Request) {
  return responder(async () => {
    await servico.reordenar(await lerCorpo(requisicao, reordenarCustos))
    return { ok: true }
  })
}
