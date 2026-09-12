import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarCanal, filtroCanais } from '@/modules/canais/schema'
import * as servico from '@/modules/canais/service/canal.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroCanais)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarCanal)), 201)
}
