import { responder } from '@/lib/api'
import * as servico from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'

/** O livro dos custos fixos, para o Mensal. */
export function GET() {
  return responder(() => servico.listarPagamentos())
}
