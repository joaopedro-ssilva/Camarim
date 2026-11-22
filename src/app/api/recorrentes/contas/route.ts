import { responder } from '@/lib/api'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

/** Os meses de custo fixo em aberto, para a fila de Contas a pagar. */
export function GET() {
  return responder(() => servico.contasEmAberto())
}
