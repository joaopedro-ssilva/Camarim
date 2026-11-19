import { describe, expect, it } from 'vitest'
import { crc32, montarZip } from './zip'

const bytes = (texto: string) => new TextEncoder().encode(texto)

describe('crc32', () => {
  it('bate com o valor de referência do formato', () => {
    // O "check value" do CRC-32 do zip: crc32("123456789") = 0xCBF43926.
    expect(crc32(bytes('123456789'))).toBe(0xcbf43926)
    expect(crc32(new Uint8Array())).toBe(0)
  })
})

describe('montarZip', () => {
  const quando = new Date('2026-11-19T15:30:00Z')
  const zip = montarZip(
    [
      { nome: 'leia-me.txt', conteudo: 'olá' },
      { nome: 'divulgação.csv', conteudo: bytes('a;b\r\n') },
    ],
    quando,
  )
  const visao = new DataView(zip.buffer)

  it('começa por um cabeçalho de arquivo e termina pelo índice com a contagem certa', () => {
    expect(visao.getUint32(0, true)).toBe(0x04034b50)
    const fim = zip.length - 22
    expect(visao.getUint32(fim, true)).toBe(0x06054b50)
    expect(visao.getUint16(fim + 10, true)).toBe(2)
    // O índice central começa onde o fim diz que começa.
    const inicioDoIndice = visao.getUint32(fim + 16, true)
    expect(visao.getUint32(inicioDoIndice, true)).toBe(0x02014b50)
  })

  it('guarda o conteúdo sem compressão, com CRC e nome em UTF-8', () => {
    const nome = bytes('leia-me.txt')
    const conteudo = bytes('olá')
    expect(visao.getUint16(6, true) & 0x0800).toBe(0x0800)
    expect(visao.getUint32(14, true)).toBe(crc32(conteudo))
    expect(visao.getUint32(18, true)).toBe(conteudo.length)
    expect(Array.from(zip.slice(30 + nome.length, 30 + nome.length + conteudo.length))).toEqual(
      Array.from(conteudo),
    )
  })

  it('aponta o segundo arquivo para o deslocamento certo', () => {
    const inicioDoIndice = visao.getUint32(zip.length - 22 + 16, true)
    const tamanhoDaPrimeiraEntrada = 46 + bytes('leia-me.txt').length
    const deslocamento = visao.getUint32(inicioDoIndice + tamanhoDaPrimeiraEntrada + 42, true)
    expect(visao.getUint32(deslocamento, true)).toBe(0x04034b50)
    const tamanhoDoNome = visao.getUint16(deslocamento + 26, true)
    const nome = new TextDecoder().decode(zip.slice(deslocamento + 30, deslocamento + 30 + tamanhoDoNome))
    expect(nome).toBe('divulgação.csv')
  })
})
