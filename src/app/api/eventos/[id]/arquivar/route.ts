import { responder } from '@/lib/api'
import * as servico from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/** Soft delete. `?desfazer=1` traz o evento de volta. */
export function POST(requisicao: Request, { params }: Contexto) {
  return responder(async () => {
    const desfazer = new URL(requisicao.url).searchParams.get('desfazer') === '1'
    await servico.arquivar((await params).id, !desfazer)
    return { arquivado: !desfazer }
  })
}
