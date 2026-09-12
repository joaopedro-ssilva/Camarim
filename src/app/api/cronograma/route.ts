import { lerCorpo, responder } from '@/lib/api'
import { criarCampanha } from '@/modules/cronograma/schema'
import * as servico from '@/modules/cronograma/service/cronograma.service'

export const runtime = 'nodejs'

/** GET pelo evento: ?eventoId=... devolve campanha + posts de uma vez. */
export function GET(requisicao: Request) {
  const eventoId = new URL(requisicao.url).searchParams.get('eventoId') ?? ''
  return responder(() => servico.doEvento(eventoId))
}

export function POST(requisicao: Request) {
  return responder(async () => servico.criar(await lerCorpo(requisicao, criarCampanha)), 201)
}
