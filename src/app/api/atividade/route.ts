import type { NextRequest } from 'next/server'
import { responder } from '@/lib/api'
import * as servico from '@/modules/auditoria/service/auditoria.service'

export const runtime = 'nodejs'

/** Uma página do registro de atividade. Filtro e cursor pela query string; o tenant, da sessão. */
export function GET(requisicao: NextRequest) {
  const parametros = requisicao.nextUrl.searchParams
  return responder(() =>
    servico.listar({
      cursor: parametros.get('cursor') ?? undefined,
      usuarioId: parametros.get('usuarioId') ?? undefined,
      eventoId: parametros.get('eventoId') ?? undefined,
    }),
  )
}
