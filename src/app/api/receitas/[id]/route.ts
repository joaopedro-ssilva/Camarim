import { lerCorpo, responder } from '@/lib/api'
import { atualizarReceita } from '@/modules/receitas/schema'
import * as servico from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarReceita)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluir((await params).id)
    return { ok: true }
  })
}
