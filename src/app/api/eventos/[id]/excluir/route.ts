import { lerCorpo, responder } from '@/lib/api'
import { excluirEvento } from '@/modules/eventos/schema'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/**
 * POST e não DELETE porque leva corpo: o nome digitado é a confirmação, e corpo
 * em DELETE é descartado por parte dos proxies no caminho.
 */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    await servico.excluirDeVez((await params).id, await lerCorpo(requisicao, excluirEvento))
    return { excluido: true }
  })
}
