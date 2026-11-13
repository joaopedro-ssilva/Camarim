import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ehErroApp } from './erros'
import { prepararImagem } from './imagem'

/** Uma imagem de verdade, gerada na hora: sem arquivo de teste no repositório. */
function imagem(largura: number, altura: number, formato: 'png' | 'jpeg' = 'png') {
  const base = sharp({
    create: { width: largura, height: altura, channels: 3, background: { r: 188, g: 242, b: 63 } },
  })
  return formato === 'png' ? base.png().toBuffer() : base.jpeg().toBuffer()
}

async function recusa(promessa: Promise<unknown>): Promise<string> {
  const erro = await promessa.then(() => null).catch((capturado: unknown) => capturado)
  if (!ehErroApp(erro)) throw new Error('esperava recusa com mensagem para a tela')
  return erro.message
}

describe('prepararImagem', () => {
  it('sai sempre WebP, reduzida ao tamanho em que é mostrada', async () => {
    const cartaz = await sharp(await prepararImagem(await imagem(3000, 4500), 'capa')).metadata()
    expect(cartaz.format).toBe('webp')
    expect(cartaz.height).toBe(2000)
    expect(cartaz.width).toBe(1333)

    const logo = await sharp(await prepararImagem(await imagem(1200, 600), 'logo')).metadata()
    expect(logo.width).toBe(512)
    expect(logo.height).toBe(256)
  })

  it('não amplia imagem pequena', async () => {
    const pequena = await sharp(await prepararImagem(await imagem(200, 100), 'capa')).metadata()
    expect(pequena.width).toBe(200)
  })

  it('joga fora EXIF e GPS da foto do celular', async () => {
    const comGps = await sharp(await imagem(400, 300, 'jpeg'))
      .withExif({ IFD0: { Make: 'Celular' }, IFD3: { GPSLatitudeRef: 'S', GPSLatitude: '23/1 33/1 0/1' } })
      .jpeg()
      .toBuffer()
    expect((await sharp(comGps).metadata()).exif).toBeDefined()

    const limpa = await sharp(await prepararImagem(comGps, 'capa')).metadata()
    expect(limpa.exif).toBeUndefined()
  })

  it('recusa SVG, que é imagem que roda script', async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    )
    expect(await recusa(prepararImagem(svg, 'logo'))).toBe('envie uma imagem JPG, PNG ou WebP')
  })

  it('recusa o que não é imagem, mesmo com nome de imagem', async () => {
    const texto = Buffer.from('isto é um PDF fingindo ser foto.jpg')
    expect(await recusa(prepararImagem(texto, 'capa'))).toBe('esse arquivo não é uma imagem que dá para abrir')
    expect(await recusa(prepararImagem(Buffer.alloc(0), 'capa'))).toBe('o arquivo chegou vazio')
  })

  it('recusa a bomba de descompressão antes de abrir', async () => {
    // 8.000 × 8.000 = 64 milhões de pixels, acima do teto de 40 milhões.
    const enorme = await sharp({
      create: { width: 8000, height: 8000, channels: 3, background: { r: 0, g: 0, b: 0 } },
    })
      .png({ compressionLevel: 9 })
      .toBuffer()
    expect(await recusa(prepararImagem(enorme, 'capa'))).toBe('esse arquivo não é uma imagem que dá para abrir')
  })
})
