import { readFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { PASTA_LOCAL } from '@/lib/armazenamento'

export const runtime = 'nodejs'

/**
 * Serve as imagens guardadas na pasta local — SÓ em desenvolvimento, quando não
 * há Vercel Blob (lib/armazenamento.ts). Em produção responde 404 sempre.
 *
 * O caminho vem da URL, então é resolvido e conferido: tem de cair DENTRO da
 * pasta. Sem isso, `../../.env.local` leria qualquer arquivo da máquina.
 */
export async function GET(_requisicao: Request, { params }: { params: Promise<{ caminho: string[] }> }) {
  if (process.env.NODE_ENV === 'production') return new Response(null, { status: 404 })
  const { caminho } = await params
  const alvo = resolve(PASTA_LOCAL, ...caminho)
  if (!alvo.startsWith(PASTA_LOCAL + sep) || !alvo.endsWith('.webp')) {
    return new Response(null, { status: 404 })
  }
  try {
    const conteudo = await readFile(alvo)
    return new Response(new Uint8Array(conteudo), {
      headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' },
    })
  } catch {
    return new Response(null, { status: 404 })
  }
}
