import { lerCorpo, responder } from '@/lib/api'
import { atualizarCanal } from '@/modules/canais/schema'
import * as servico from '@/modules/canais/service/canal.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarCanal)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluir((await params).id))
}
