/**
 * Cadastro de pessoas. A rota nao tem logica: le, valida e chama o service.
 */
import { lerBusca, lerCorpo, responder } from '@/lib/api'
import { criarPessoa, filtroPessoas } from '@/modules/pessoas/schema'
import * as servico from '@/modules/pessoas/service/pessoa.service'

export const runtime = 'nodejs'

export function GET(requisicao: Request) {
  return responder(() => servico.listar(lerBusca(requisicao, filtroPessoas)))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarPessoa)), 201)
}
