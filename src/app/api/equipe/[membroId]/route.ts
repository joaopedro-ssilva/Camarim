import { lerCorpo, responder } from '@/lib/api'
import { definirModoDeAcesso } from '@/modules/organizacao/schema'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ membroId: string }> }

/** Gestor, visualizador ou por evento. Só o dono. */
export function PATCH(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    const entrada = await lerCorpo(requisicao, definirModoDeAcesso)
    await servico.definirModoDeAcesso((await params).membroId, entrada)
    return entrada
  })
}
