import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarCategoria, filtroCategorias } from '@/modules/categorias/schema'
import * as servico from '@/modules/categorias/service/categoria.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroCategorias)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarCategoria)), 201)
}
