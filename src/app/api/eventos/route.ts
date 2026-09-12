import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarEvento, filtroEventos } from '@/modules/eventos/schema'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroEventos)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarEvento)), 201)
}
