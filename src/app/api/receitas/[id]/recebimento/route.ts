import { lerCorpo, responder } from '@/lib/api'
import { registrarRecebimento } from '@/modules/receitas/schema'
import * as servico from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** "Caiu": quanto entrou de verdade e em que dia. */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.registrarRecebimentoDaReceita(
      (await params).id,
      await lerCorpo(requisicao, registrarRecebimento),
    ),
  )
}
