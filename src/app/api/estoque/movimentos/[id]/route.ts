import { responder } from '@/lib/api'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluirMovimento((await params).id)
    return { ok: true }
  })
}
