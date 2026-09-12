import { registrarNoSentry } from '@/lib/api'
import { ehErroApp } from '@/lib/erros'
import * as servico from '@/modules/relatorios/service/exportacao.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

/**
 * Download direto do CSV do evento.
 *
 * Não usa o `responder()` de lib/api porque a resposta não é JSON: é um
 * arquivo, com `Content-Disposition` para o navegador salvar em vez de exibir.
 * O tratamento de erro é o mesmo em espírito — erro de negócio vira o status
 * dele, o resto vira 500.
 */
export async function GET(_requisicao: Request, { params }: Contexto) {
  try {
    const arquivo = await servico.exportarEvento((await params).id)

    return new Response(arquivo.conteudo, {
      headers: {
        // charset=utf-8 junto com o BOM: o BOM resolve o duplo clique no
        // Excel, o charset resolve quem abre pelo navegador.
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${arquivo.nome}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (erro) {
    if (ehErroApp(erro)) {
      return Response.json({ erro: erro.message, codigo: erro.codigo }, { status: erro.status })
    }
    console.error('falha ao exportar evento', erro)
    await registrarNoSentry(erro)
    return Response.json({ erro: 'não consegui gerar o arquivo' }, { status: 500 })
  }
}
