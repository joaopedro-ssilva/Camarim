import { lerCorpo, responder } from '@/lib/api'
import { definirAcessoAoEvento } from '@/modules/organizacao/schema'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ membroId: string; eventoId: string }> }

/** `{ papel: 'editor' | 'leitor' | null }` — null tira o acesso. Só o dono. */
export function PUT(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    const { membroId, eventoId } = await params
    const entrada = await lerCorpo(requisicao, definirAcessoAoEvento)
    await servico.definirAcessoAoEvento(membroId, eventoId, entrada)
    return entrada
  })
}
