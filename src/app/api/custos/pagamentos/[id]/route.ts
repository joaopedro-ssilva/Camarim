import { responder } from '@/lib/api'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Apaga um lançamento do livro. Devolve a conta como ficou. */
export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluirPagamento((await params).id))
}
