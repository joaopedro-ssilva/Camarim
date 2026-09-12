import { lerCorpo, responder } from '@/lib/api'
import { atualizarLocal } from '@/modules/locais/schema'
import * as servico from '@/modules/locais/service/local.service'

export const runtime = 'nodejs'

interface Contexto {
  params: Promise<{ id: string }>
}

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarLocal)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluir((await params).id))
}
