import { responder } from '@/lib/api'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluirPagamento((await params).id)
    return { excluido: true }
  })
}
