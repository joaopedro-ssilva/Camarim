import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

export function GET() {
  return responder(() => servico.equipe())
}
