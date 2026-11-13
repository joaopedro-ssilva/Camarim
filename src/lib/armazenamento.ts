/**
 * Armazenamento de arquivos: hoje, só imagem (logo da produtora e foto do
 * cartaz). Em produção é o Vercel Blob; em desenvolvimento, uma pasta local.
 *
 * ## Credencial
 *
 * O Blob da Vercel foi criado com o prefixo `BLOBCAMARIM_`, então as variáveis
 * vêm com esse nome — e o SDK só conhece os nomes sem prefixo. Por isso a
 * credencial é passada aqui, de mão, na ordem em que o SDK a usaria:
 *  1. `BLOBCAMARIM_READ_WRITE_TOKEN` (ou `BLOB_READ_WRITE_TOKEN`), se existir;
 *  2. senão OIDC: na Vercel, o SDK pega o token da própria função, e basta o
 *     `storeId` (`BLOBCAMARIM_STORE_ID` ou `BLOB_STORE_ID`). Sem segredo
 *     guardado em variável nenhuma.
 *
 * ## O que vai para lá, e com que nome
 *
 * `organizacoes/<id da organização>/<o que é>/<aleatório>.webp`. O pedaço
 * aleatório (uuid) é o que impede adivinhar a URL de uma imagem — o Blob é
 * PÚBLICO, como o de qualquer site: quem tem o link vê. Logo e cartaz são feitos
 * para serem vistos; nada financeiro passa por aqui, e não deve passar.
 *
 * Nome novo a cada envio, nunca sobrescrever: a URL antiga pode estar em cache
 * de navegador e de CDN, e trocar o conteúdo debaixo dela mostraria a foto
 * velha por horas.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { del, list, put } from '@vercel/blob'

const token = process.env.BLOBCAMARIM_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN || undefined
const storeId = process.env.BLOBCAMARIM_STORE_ID || process.env.BLOB_STORE_ID || undefined

/** Na Vercel o OIDC existe sozinho; fora dela, só com token. */
const noBlob = Boolean(token) || (Boolean(storeId) && Boolean(process.env.VERCEL))

/** Pasta local de desenvolvimento, servida por /api/arquivos-locais. Fora do git. */
export const PASTA_LOCAL = resolve(process.cwd(), '.armazenamento-local')
export const PREFIXO_LOCAL = '/api/arquivos-locais/'
const local = !noBlob && process.env.NODE_ENV !== 'production'

/** Dá para enviar imagem neste ambiente? Em produção sem Blob, não: a tela diz "em breve". */
export function armazenamentoDisponivel(): boolean {
  return noBlob || local
}

const credencial = () => (token ? { token } : storeId ? { storeId } : {})

export type TipoDeImagem = 'logo' | 'capa'

/**
 * Guarda a imagem (já recomprimida por `lib/imagem.ts`) e devolve a URL pública.
 * O caminho é montado AQUI, com ids que o service já validou como uuid — nunca
 * com texto vindo do cliente.
 */
export async function guardarImagem(
  organizacaoId: string,
  tipo: TipoDeImagem,
  conteudo: Buffer,
): Promise<string> {
  const caminho = `organizacoes/${organizacaoId}/${tipo}/${randomUUID()}.webp`

  if (noBlob) {
    const resultado = await put(caminho, conteudo, {
      access: 'public',
      contentType: 'image/webp',
      addRandomSuffix: false,
      // Um ano: o nome nunca se repete, então o conteúdo de uma URL nunca muda.
      cacheControlMaxAge: 60 * 60 * 24 * 365,
      ...credencial(),
    })
    return resultado.url
  }
  if (!local) throw new Error('armazenamento de arquivos não configurado')

  const destino = join(PASTA_LOCAL, ...caminho.split('/'))
  await mkdir(dirname(destino), { recursive: true })
  await writeFile(destino, conteudo)
  return `${PREFIXO_LOCAL}${caminho}`
}

/**
 * Apaga uma imagem que saiu de uso (trocada, removida, evento excluído).
 * Melhor esforço: a mudança no banco já aconteceu e é a que importa; uma imagem
 * órfã custa centavos, um erro aqui desfazendo a troca custaria a confiança.
 */
export async function apagarImagem(url: string | null | undefined): Promise<void> {
  if (!url) return
  try {
    if (url.startsWith(PREFIXO_LOCAL)) {
      const alvo = resolve(PASTA_LOCAL, ...url.slice(PREFIXO_LOCAL.length).split('/'))
      // Nunca fora da pasta, mesmo que alguém grave uma URL torta no banco.
      if (alvo.startsWith(PASTA_LOCAL + sep)) await unlink(alvo)
      return
    }
    if (noBlob) await del(url, credencial())
  } catch (erro) {
    console.error('não consegui apagar a imagem antiga', url, erro)
  }
}

/** Tudo o que a organização guardou, de uma vez: ela foi excluída. Melhor esforço. */
export async function apagarImagensDaOrganizacao(organizacaoId: string): Promise<void> {
  const prefixo = `organizacoes/${organizacaoId}/`
  try {
    if (noBlob) {
      let cursor: string | undefined
      do {
        const pagina = await list({ prefix: prefixo, cursor, limit: 1000, ...credencial() })
        if (pagina.blobs.length > 0) await del(pagina.blobs.map((blob) => blob.url), credencial())
        cursor = pagina.hasMore ? pagina.cursor : undefined
      } while (cursor)
      return
    }
    if (local) await rm(join(PASTA_LOCAL, 'organizacoes', organizacaoId), { recursive: true, force: true })
  } catch (erro) {
    console.error('não consegui apagar as imagens da organização excluída', organizacaoId, erro)
  }
}
