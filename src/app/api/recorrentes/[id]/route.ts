import { lerCorpo, responder } from '@/lib/api'
import { atualizarCustoRecorrente } from '@/modules/recorrentes/schema'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarCustoRecorrente)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluir((await params).id)
    return { excluido: true }
  })
}
