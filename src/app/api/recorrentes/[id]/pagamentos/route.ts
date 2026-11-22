import { lerCorpo, responder } from '@/lib/api'
import { pagarCompetencia } from '@/modules/recorrentes/schema'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Paga um mês do custo fixo, ou o dispensa. */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.pagarMes((await params).id, await lerCorpo(requisicao, pagarCompetencia))
    return { registrado: true }
  })
}
