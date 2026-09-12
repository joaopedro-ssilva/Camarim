import { lerCorpo, responder } from '@/lib/api'
import { criarPost } from '@/modules/cronograma/schema'
import * as servico from '@/modules/cronograma/service/cronograma.service'

export const runtime = 'nodejs'

export function POST(requisicao: Request) {
  return responder(
    async () => servico.criarPostPlanejado(await lerCorpo(requisicao, criarPost)),
    201,
  )
}
