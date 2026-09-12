import { lerCorpo, responder } from '@/lib/api'
import { atualizarEvento } from '@/modules/eventos/schema'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.obter((await params).id))
}

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarEvento)),
  )
}
