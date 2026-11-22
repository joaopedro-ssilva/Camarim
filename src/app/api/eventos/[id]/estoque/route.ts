import { lerCorpo, responder } from '@/lib/api'
import { salvarFolha } from '@/modules/estoque/schema'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** A folha da festa: o que foi levado do estoque e o que sobrou. */
export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.folhaDoEvento((await params).id))
}

export function PUT(requisicao: Request, { params }: Contexto) {
  return responder(async () =>
    servico.salvarFolha((await params).id, await lerCorpo(requisicao, salvarFolha)),
  )
}
