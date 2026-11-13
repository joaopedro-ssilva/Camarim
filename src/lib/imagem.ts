/**
 * Toda imagem enviada é DECODIFICADA e codificada de novo antes de ser guardada.
 * Não se guarda o arquivo que chegou, nunca. Isso resolve quatro problemas de uma
 * vez:
 *
 *  1. Arquivo disfarçado. Extensão e `Content-Type` são o que o cliente diz;
 *     o `sharp` lê o conteúdo. O que não decodifica como imagem é recusado.
 *  2. SVG fica de fora: é imagem que roda script, e servido do nosso domínio
 *     seria XSS guardado. A lista de formatos aceitos é fechada.
 *  3. Metadados. Foto de celular carrega GPS de onde foi tirada. Recodificar
 *     sem `withMetadata` joga fora EXIF, GPS e o resto — depois de usar a
 *     orientação para girar a imagem do jeito certo.
 *  4. Tamanho. Uma arte de 12 MB vira um WebP de ~150 KB, no tamanho em que
 *     ela é mostrada. O plano grátis do Blob tem 1 GB.
 *
 * `limitInputPixels` barra a "bomba de descompressão": um PNG pequeno que
 * declara 50.000 × 50.000 pixels e derrubaria a função ao abrir.
 */
import sharp from 'sharp'
import { entradaInvalida } from './erros'
import { TAMANHO_MAXIMO_DE_IMAGEM } from './tamanho-de-imagem'

const FORMATOS_ACEITOS = new Set(['jpeg', 'png', 'webp', 'avif', 'heif', 'gif'])

/** Até onde cada uso precisa de pixel: o cartaz ocupa no máximo meia tela; a logo, um quadrado. */
const DIMENSOES: Record<'logo' | 'capa', { largura: number; altura: number }> = {
  logo: { largura: 512, altura: 512 },
  capa: { largura: 1600, altura: 2000 },
}

export async function prepararImagem(bytes: Buffer, uso: 'logo' | 'capa'): Promise<Buffer> {
  if (bytes.byteLength === 0) throw entradaInvalida('o arquivo chegou vazio')
  if (bytes.byteLength > TAMANHO_MAXIMO_DE_IMAGEM) throw entradaInvalida('a imagem passa de 4 MB')

  const leitor = sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'error', animated: false })
  let formato: string | undefined
  try {
    formato = (await leitor.metadata()).format
  } catch {
    throw entradaInvalida('esse arquivo não é uma imagem que dá para abrir')
  }
  if (!formato || !FORMATOS_ACEITOS.has(formato)) {
    throw entradaInvalida('envie uma imagem JPG, PNG ou WebP')
  }

  const { largura, altura } = DIMENSOES[uso]
  try {
    return await leitor
      .rotate() // aplica a orientação do EXIF antes de o EXIF ir embora
      .resize({ width: largura, height: altura, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: uso === 'logo' ? 90 : 82 })
      .toBuffer()
  } catch {
    throw entradaInvalida('esse arquivo não é uma imagem que dá para abrir')
  }
}
