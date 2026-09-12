import { lerCorpo, responder } from '@/lib/api'
import { atualizarPost } from '@/modules/cronograma/schema'
import * as servico from '@/modules/cronograma/service/cronograma.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizarPostPlanejado((await params).id, await lerCorpo(requisicao, atualizarPost)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluirPostPlanejado((await params).id)
    return { excluido: true }
  })
}
