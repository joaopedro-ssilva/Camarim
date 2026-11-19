import { responder } from '@/lib/api'
import { sairDaOrganizacao } from '@/lib/sair-da-organizacao'

export const runtime = 'nodejs'

/** A própria pessoa sai da organização da sessão (lib/sair-da-organizacao.ts). */
export function POST() {
  return responder(async () => {
    await sairDaOrganizacao()
    return { ok: true }
  })
}
