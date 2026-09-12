import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarCustoRecorrente, filtroRecorrentes } from '@/modules/recorrentes/schema'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroRecorrentes)))
}

export function POST(requisicao: Request) {
  return responder(
    async () => servico.criar(await lerCorpo(requisicao, criarCustoRecorrente)),
    201,
  )
}
