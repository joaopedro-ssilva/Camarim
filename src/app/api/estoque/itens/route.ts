import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarItem, filtroDeItens } from '@/modules/estoque/schema'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(async () => servico.listarItens(lerBusca(requisicao, filtroDeItens)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criarItem(await lerCorpo(requisicao, criarItem)), 201)
}
