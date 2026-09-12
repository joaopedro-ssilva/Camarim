import { responder } from '@/lib/api'
import * as servico from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'

/** Contas a pagar. Sem `eventoId`, e a visao da organizacao inteira. */
export function GET(requisicao: Request) {
  return responder(() => {
    const eventoId = new URL(requisicao.url).searchParams.get('eventoId')
    return servico.listarPendencias(eventoId ?? undefined)
  })
}
