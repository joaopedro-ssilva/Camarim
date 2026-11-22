import { lerCorpo, responder } from '@/lib/api'
import { atualizarItem } from '@/modules/estoque/schema'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizarItem((await params).id, await lerCorpo(requisicao, atualizarItem)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluirItem((await params).id))
}
