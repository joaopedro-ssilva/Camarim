import { responder } from '@/lib/api'
import * as servico from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'

/** O dinheiro que a produtora espera, na ordem de quando deve cair. */
export function GET() {
  return responder(() => servico.listarAReceber())
}
