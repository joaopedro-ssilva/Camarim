import { responder } from '@/lib/api'
import { duplicarEvento } from '@/modules/eventos/schema'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Rascunho para pre-preencher o formulario, com a data da semana seguinte. */
export function GET(_requisicao: Request, { params }: Contexto) {
  return responder(async () => servico.prepararDuplicacao((await params).id))
}

export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    const corpo = await requisicao.json()
    const entrada = duplicarEvento.parse({ ...corpo, origemId: (await params).id })
    return servico.duplicar(entrada)
  }, 201)
}
