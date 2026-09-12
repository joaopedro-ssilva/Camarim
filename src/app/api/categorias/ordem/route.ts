import { lerCorpo, responder } from '@/lib/api'
import { reordenarCategorias } from '@/modules/categorias/schema'
import * as servico from '@/modules/categorias/service/categoria.service'

export const runtime = 'nodejs'

export function PUT(requisicao: Request) {
  return responder(async () => {
    await servico.reordenar(await lerCorpo(requisicao, reordenarCategorias))
    return { ok: true }
  })
}
