import { describe, expect, it } from 'vitest'
import { escreverPreferencias, lerPreferencias } from './preferencias'

describe('lerPreferencias', () => {
  it('lê o que a própria aplicação escreveu', () => {
    const bruto = escreverPreferencias({ 'eventos.modo': 'tabela', 'custos.modo': 'lista' })
    expect(lerPreferencias(bruto)).toEqual({ 'eventos.modo': 'tabela', 'custos.modo': 'lista' })
  })

  it('cookie ausente, ilegível ou de outro formato vira "sem preferência"', () => {
    expect(lerPreferencias(undefined)).toEqual({})
    expect(lerPreferencias('%7Blixo')).toEqual({})
    expect(lerPreferencias(encodeURIComponent('[1,2]'))).toEqual({})
    expect(lerPreferencias(encodeURIComponent('"texto"'))).toEqual({})
  })

  it('descarta chave torta, valor que não é texto e valor longo', () => {
    const bruto = encodeURIComponent(
      JSON.stringify({
        'eventos.modo': 'tabela',
        'Chave Com Espaço': 'x',
        '__proto__.x': 'y',
        'grade.densidade': 42,
        'comparativo.coluna': 'x'.repeat(100),
      }),
    )
    expect(lerPreferencias(bruto)).toEqual({ 'eventos.modo': 'tabela' })
  })

  it('não aceita cookie gigante', () => {
    expect(lerPreferencias('a'.repeat(5000))).toEqual({})
  })
})
