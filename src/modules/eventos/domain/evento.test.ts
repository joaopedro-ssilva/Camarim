import { describe, expect, it } from 'vitest'
import { nomeConfere } from './evento'

describe('nomeConfere', () => {
  it('aceita o nome sem olhar maiúscula nem espaço sobrando', () => {
    expect(nomeConfere('  sexta   baile ', 'Sexta Baile')).toBe(true)
  })

  it('acento faz parte do nome', () => {
    expect(nomeConfere('sertanejo sao joao', 'Sertanejo São João')).toBe(false)
  })

  it('recusa outro nome, pedaço do nome e vazio', () => {
    expect(nomeConfere('Sexta', 'Sexta Baile')).toBe(false)
    expect(nomeConfere('Sábado Baile', 'Sexta Baile')).toBe(false)
    expect(nomeConfere('   ', '   ')).toBe(false)
  })
})
