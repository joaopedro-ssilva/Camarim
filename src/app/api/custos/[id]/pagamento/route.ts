import { lerCorpo, responder } from '@/lib/api'
import { registrarPagamento } from '@/modules/custos/schema'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Registrar pagamento: valor (total ou parcial), data, forma e comprovante. */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.registrarPagamento((await params).id, await lerCorpo(requisicao, registrarPagamento)),
  )
}
