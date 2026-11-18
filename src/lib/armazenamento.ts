/**
 * Armazenamento de arquivos: hoje, só imagem (logo da produtora e foto do
 * cartaz). Três destinos, nesta ordem:
 *
 *  1. **Cloudflare R2**, quando configurado (`R2_*`). É o da VPS
 *     (docs/DEPLOY-VPS.md): API compatível com S3, assinada com `aws4fetch`
 *     — poucos KB, em vez do SDK da AWS.
 *  2. **Vercel Blob**, enquanto o sistema roda na Vercel. O store foi criado
 *     com o prefixo `BLOBCAMARIM_`, e o SDK só conhece os nomes sem prefixo: a
 *     credencial é passada de mão — token, se houver; senão OIDC, que só existe
 *     dentro da Vercel, com o `storeId`.
 *  3. **Pasta local**, só em desenvolvimento, servida por /api/arquivos-locais.
 *
 * ## O que vai para lá, e com que nome
 *
 * `organizacoes/<id da organização>/<o que é>/<aleatório>.webp`. O pedaço
 * aleatório (uuid) é o que impede adivinhar a URL — o armazenamento é PÚBLICO,
 * como o de qualquer site: quem tem o link vê. Logo e cartaz são feitos para
 * serem vistos; nada financeiro passa por aqui, e não deve passar.
 *
 * Nome novo a cada envio, nunca sobrescrever: a URL antiga pode estar em cache
 * de navegador e de CDN, e trocar o conteúdo debaixo dela mostraria a foto
 * velha por horas.
 */
import { randomUUID } from 'node:crypto'
import { mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import { del, list, put } from '@vercel/blob'
import { AwsClient } from 'aws4fetch'

// ---------------------------------------------------------------- R2
const r2 = {
  endpoint: process.env.R2_ENDPOINT?.replace(/\/+$/, ''),
  bucket: process.env.R2_BUCKET_IMAGENS,
  chave: process.env.R2_CHAVE_ID,
  segredo: process.env.R2_CHAVE_SECRETA,
  /** Endereço público do bucket: domínio próprio ou o r2.dev. Sem barra no fim. */
  publica: process.env.R2_URL_PUBLICA?.replace(/\/+$/, ''),
}
const noR2 = Boolean(r2.endpoint && r2.bucket && r2.chave && r2.segredo && r2.publica)
const clienteR2 = noR2
  ? new AwsClient({ accessKeyId: r2.chave!, secretAccessKey: r2.segredo!, service: 's3', region: 'auto' })
  : null
const urlDoObjeto = (chave: string) => `${r2.endpoint}/${r2.bucket}/${chave.split('/').map(encodeURIComponent).join('/')}`

async function r2Requisicao(url: string, init: RequestInit): Promise<Response> {
  const resposta = await clienteR2!.fetch(url, init)
  if (!resposta.ok && resposta.status !== 404) {
    throw new Error(`R2 respondeu ${resposta.status}: ${(await resposta.text()).slice(0, 200)}`)
  }
  return resposta
}

// ---------------------------------------------------------------- Vercel Blob
const token = process.env.BLOBCAMARIM_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN || undefined
const storeId = process.env.BLOBCAMARIM_STORE_ID || process.env.BLOB_STORE_ID || undefined
/** Na Vercel o OIDC existe sozinho; fora dela, só com token. */
const noBlob = Boolean(token) || (Boolean(storeId) && Boolean(process.env.VERCEL))
const credencialDoBlob = () => (token ? { token } : storeId ? { storeId } : {})
const ehDoBlob = (url: string) => /\.blob\.vercel-storage\.com\//.test(url)

// ---------------------------------------------------------------- local
/** Pasta local de desenvolvimento, servida por /api/arquivos-locais. Fora do git. */
export const PASTA_LOCAL = resolve(process.cwd(), '.armazenamento-local')
export const PREFIXO_LOCAL = '/api/arquivos-locais/'
const local = !noR2 && !noBlob && process.env.NODE_ENV !== 'production'

/** Dá para enviar imagem neste ambiente? Em produção sem destino, não: a tela diz "em breve". */
export function armazenamentoDisponivel(): boolean {
  return noR2 || noBlob || local
}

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

  if (noR2) {
    await r2Requisicao(urlDoObjeto(caminho), {
      method: 'PUT',
      body: new Uint8Array(conteudo),
      headers: {
        'content-type': 'image/webp',
        // Um ano: o nome nunca se repete, então o conteúdo de uma URL nunca muda.
        'cache-control': 'public, max-age=31536000, immutable',
      },
    })
    return `${r2.publica}/${caminho}`
  }

  if (noBlob) {
    const resultado = await put(caminho, conteudo, {
      access: 'public',
      contentType: 'image/webp',
      addRandomSuffix: false,
      cacheControlMaxAge: 60 * 60 * 24 * 365,
      ...credencialDoBlob(),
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
 * Apaga uma imagem que saiu de uso (trocada, removida, organização excluída).
 * Melhor esforço: a mudança no banco já aconteceu e é a que importa; uma imagem
 * órfã custa centavos, um erro aqui desfazendo a troca custaria a confiança.
 *
 * Decide pelo ENDEREÇO da imagem, não pelo destino atual: na transição da
 * Vercel para a VPS, uma foto antiga do Blob trocada já no R2 ainda é apagada
 * no Blob (se houver token para isso).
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
    if (noR2 && url.startsWith(`${r2.publica}/organizacoes/`)) {
      await r2Requisicao(urlDoObjeto(url.slice(r2.publica!.length + 1)), { method: 'DELETE' })
      return
    }
    if (noBlob && ehDoBlob(url)) await del(url, credencialDoBlob())
  } catch (erro) {
    console.error('não consegui apagar a imagem antiga', url, erro)
  }
}

/** Tudo o que a organização guardou, de uma vez: ela foi excluída. Melhor esforço. */
export async function apagarImagensDaOrganizacao(organizacaoId: string): Promise<void> {
  const prefixo = `organizacoes/${organizacaoId}/`
  try {
    if (noR2) {
      let continuacao: string | undefined
      do {
        const busca = new URLSearchParams({ 'list-type': '2', prefix: prefixo })
        if (continuacao) busca.set('continuation-token', continuacao)
        const xml = await (await r2Requisicao(`${r2.endpoint}/${r2.bucket}?${busca}`, { method: 'GET' })).text()
        const chaves = [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((achado) => achado[1]!)
        for (const chave of chaves) {
          // A listagem devolve a chave com entidades XML; o prefixo é de uuid, então só &amp; importaria.
          await r2Requisicao(urlDoObjeto(chave.replace(/&amp;/g, '&')), { method: 'DELETE' })
        }
        continuacao = /<IsTruncated>true<\/IsTruncated>/.test(xml)
          ? xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1]
          : undefined
      } while (continuacao)
    }
    if (noBlob) {
      let cursor: string | undefined
      do {
        const pagina = await list({ prefix: prefixo, cursor, limit: 1000, ...credencialDoBlob() })
        if (pagina.blobs.length > 0) await del(pagina.blobs.map((blob) => blob.url), credencialDoBlob())
        cursor = pagina.hasMore ? pagina.cursor : undefined
      } while (cursor)
    }
    if (local) await rm(join(PASTA_LOCAL, 'organizacoes', organizacaoId), { recursive: true, force: true })
  } catch (erro) {
    console.error('não consegui apagar as imagens da organização excluída', organizacaoId, erro)
  }
}
