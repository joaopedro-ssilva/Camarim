import { lerImagem, responder } from '@/lib/api'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Foto do cartaz: multipart com o campo `arquivo`. Devolve a URL nova. */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.definirCapa((await params).id, await lerImagem(requisicao)))
}

/** Tira a foto: o cartaz volta à arte da cor do evento. */
export function DELETE(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.removerCapa((await params).id))
}
