/**
 * Um .zip mínimo, sem compressão ("store"), escrito à mão.
 *
 * Existe para a exportação da organização (várias planilhas num arquivo só)
 * sem instalar biblioteca: o formato sem compressão são três estruturas de
 * cabeçalho e um CRC-32, e as planilhas são pequenas — comprimir economizaria
 * pouco e custaria uma dependência. Abre no Explorador do Windows, no Finder e
 * no `unzip`; os nomes vão em UTF-8 (bit 11), para "divulgação.csv" não virar
 * "divulgaÃ§Ã£o.csv".
 *
 * Função pura: entram arquivos, saem bytes. Limite do formato sem ZIP64: 4 GB
 * no total e 65.535 arquivos, longe de qualquer exportação daqui.
 */

export interface ArquivoNoZip {
  nome: string
  conteudo: string | Uint8Array
}

const TABELA_CRC = (() => {
  const tabela = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    tabela[n] = c >>> 0
  }
  return tabela
})()

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (TABELA_CRC[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** Data e hora no formato do MS-DOS, que é o que o zip guarda. */
function dataDos(quando: Date): { hora: number; data: number } {
  return {
    hora: (quando.getUTCHours() << 11) | (quando.getUTCMinutes() << 5) | (quando.getUTCSeconds() >> 1),
    data: ((quando.getUTCFullYear() - 1980) << 9) | ((quando.getUTCMonth() + 1) << 5) | quando.getUTCDate(),
  }
}

const UTF8_NOS_NOMES = 0x0800

export function montarZip(arquivos: ArquivoNoZip[], quando: Date): Uint8Array {
  const codificador = new TextEncoder()
  const { hora, data } = dataDos(quando)
  const locais: Uint8Array[] = []
  const centrais: Uint8Array[] = []
  let deslocamento = 0

  for (const arquivo of arquivos) {
    const nome = codificador.encode(arquivo.nome)
    const conteudo =
      typeof arquivo.conteudo === 'string' ? codificador.encode(arquivo.conteudo) : arquivo.conteudo
    const crc = crc32(conteudo)

    const local = new Uint8Array(30 + nome.length + conteudo.length)
    const l = new DataView(local.buffer)
    l.setUint32(0, 0x04034b50, true)
    l.setUint16(4, 20, true)
    l.setUint16(6, UTF8_NOS_NOMES, true)
    l.setUint16(8, 0, true)
    l.setUint16(10, hora, true)
    l.setUint16(12, data, true)
    l.setUint32(14, crc, true)
    l.setUint32(18, conteudo.length, true)
    l.setUint32(22, conteudo.length, true)
    l.setUint16(26, nome.length, true)
    l.setUint16(28, 0, true)
    local.set(nome, 30)
    local.set(conteudo, 30 + nome.length)

    const central = new Uint8Array(46 + nome.length)
    const c = new DataView(central.buffer)
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(8, UTF8_NOS_NOMES, true)
    c.setUint16(10, 0, true)
    c.setUint16(12, hora, true)
    c.setUint16(14, data, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, conteudo.length, true)
    c.setUint32(24, conteudo.length, true)
    c.setUint16(28, nome.length, true)
    // extra, comentário, disco, atributos internos e externos: tudo zero.
    c.setUint32(42, deslocamento, true)
    central.set(nome, 46)

    locais.push(local)
    centrais.push(central)
    deslocamento += local.length
  }

  const tamanhoCentral = centrais.reduce((soma, parte) => soma + parte.length, 0)
  const fim = new Uint8Array(22)
  const f = new DataView(fim.buffer)
  f.setUint32(0, 0x06054b50, true)
  f.setUint16(8, arquivos.length, true)
  f.setUint16(10, arquivos.length, true)
  f.setUint32(12, tamanhoCentral, true)
  f.setUint32(16, deslocamento, true)

  const total = new Uint8Array(deslocamento + tamanhoCentral + fim.length)
  let posicao = 0
  for (const parte of [...locais, ...centrais, fim]) {
    total.set(parte, posicao)
    posicao += parte.length
  }
  return total
}
