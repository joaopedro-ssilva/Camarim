import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarLocal, filtroLocais } from '@/modules/locais/schema'
import * as servico from '@/modules/locais/service/local.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroLocais)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarLocal)), 201)
}
