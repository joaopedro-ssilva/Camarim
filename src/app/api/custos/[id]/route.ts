import { lerCorpo, responder } from '@/lib/api'
import { atualizarCusto } from '@/modules/custos/schema'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** PATCH da linha isolada: e o que a grade dispara a cada celula editada. */
export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarCusto)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluir((await params).id)
    return { ok: true }
  })
}
