import { lerCorpo, responder } from '@/lib/api'
import { entradaInvalida } from '@/lib/erros'
import { criarCusto } from '@/modules/custos/schema'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => {
    const eventoId = new URL(requisicao.url).searchParams.get('eventoId')
    if (!eventoId) throw entradaInvalida('informe o evento')
    return servico.listarDoEvento(eventoId)
  })
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarCusto)), 201)
}
