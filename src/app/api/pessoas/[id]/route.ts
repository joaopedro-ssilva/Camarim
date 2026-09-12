import { lerCorpo, responder } from '@/lib/api'
import { atualizarPessoa } from '@/modules/pessoas/schema'
import * as servico from '@/modules/pessoas/service/pessoa.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.obter((await params).id))
}

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarPessoa)),
  )
}

/**
 * LGPD: devolve o que realmente aconteceu (exclusao ou anonimizacao) para a
 * interface poder contar ao usuario. Ver pessoa.service.
 */
export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluir((await params).id))
}
