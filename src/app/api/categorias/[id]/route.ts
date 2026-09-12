import { lerCorpo, responder } from '@/lib/api'
import { atualizarCategoria } from '@/modules/categorias/schema'
import * as servico from '@/modules/categorias/service/categoria.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.atualizar((await params).id, await lerCorpo(requisicao, atualizarCategoria)),
  )
}

export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.excluir((await params).id))
}
