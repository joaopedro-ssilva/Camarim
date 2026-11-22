import { lerCorpo, responder } from '@/lib/api'
import { registrarMovimento } from '@/modules/estoque/schema'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

/** Compra, perda ou contagem. Devolve o item com o saldo novo. */
export function POST(requisicao: Request) {
  return responder(
    async () => servico.registrarMovimento(await lerCorpo(requisicao, registrarMovimento)),
    201,
  )
}
