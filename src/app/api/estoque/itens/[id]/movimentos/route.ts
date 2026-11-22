import { responder } from '@/lib/api'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** O livro de um item, do mais novo para o mais antigo. */
export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.movimentosDoItem((await params).id))
}
