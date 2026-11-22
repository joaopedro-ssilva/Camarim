import { responder } from '@/lib/api'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

export function GET() {
  return responder(() => servico.listarArquivados())
}
