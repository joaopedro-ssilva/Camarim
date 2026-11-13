import { lerImagem, responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

/** Logo da produtora: multipart com o campo `arquivo`. Devolve a URL nova. */
export function POST(requisicao: Request) {
  return responder(async () => servico.definirLogo(await lerImagem(requisicao)))
}

/** Volta ao quadrado com as iniciais. */
export function DELETE() {
  return responder(() => servico.removerLogo())
}
