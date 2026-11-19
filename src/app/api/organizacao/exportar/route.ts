import { registrarNoSentry } from '@/lib/api'
import { ehErroApp } from '@/lib/erros'
import * as servico from '@/modules/relatorios/service/exportacao-da-organizacao.service'

export const runtime = 'nodejs'

/**
 * Download do .zip com a organização inteira. Como o CSV do evento, não passa
 * pelo `responder()`: a resposta é arquivo, não JSON.
 */
export async function GET() {
  try {
    const arquivo = await servico.exportarOrganizacao()
    return new Response(arquivo.bytes as BodyInit, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${arquivo.nome}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (erro) {
    if (ehErroApp(erro)) {
      return Response.json({ erro: erro.message, codigo: erro.codigo }, { status: erro.status })
    }
    console.error('falha ao exportar a organização', erro)
    await registrarNoSentry(erro)
    return Response.json({ erro: 'não consegui gerar o arquivo' }, { status: 500 })
  }
}
