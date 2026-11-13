import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ membroId: string }> }

/** Os eventos da produtora, com o papel deste membro em cada um. Só o dono. */
export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.eventosDoMembro((await params).membroId))
}
