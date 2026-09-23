import { lerCorpo, responder } from '@/lib/api'
import { atualizarDadosDaOrganizacao } from '@/modules/organizacao/schema'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

/** Nome, nome fantasia e fuso da organização da sessão. */
export function PATCH(requisicao: Request) {
  return responder(async () => {
    await servico.atualizarDados(await lerCorpo(requisicao, atualizarDadosDaOrganizacao))
    return { ok: true }
  })
}
