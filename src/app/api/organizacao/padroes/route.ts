/**
 * Cria perfil, categorias e canais padrao da organizacao. Idempotente.
 * Chamada uma vez, logo depois de criar a organizacao.
 */
import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

export function POST() {
  return responder(() => servico.prepararOrganizacao(), 201)
}
