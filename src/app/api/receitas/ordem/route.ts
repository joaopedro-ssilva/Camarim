import { lerCorpo, responder } from '@/lib/api'
import { reordenarReceitas } from '@/modules/receitas/schema'
import * as servico from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'

export function PUT(requisicao: Request) {
  return responder(async () => {
    await servico.reordenar(await lerCorpo(requisicao, reordenarReceitas))
    return { ok: true }
  })
}
