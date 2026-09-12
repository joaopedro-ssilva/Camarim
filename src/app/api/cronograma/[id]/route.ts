import { lerCorpo, responder } from '@/lib/api'
import { atualizarCampanha } from '@/modules/cronograma/schema'
import * as servico from '@/modules/cronograma/service/cronograma.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarCampanha)),
  )
}
