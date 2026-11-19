import { describe, expect, it } from 'vitest'
import { NOME_MAXIMO, validarNomeDaPessoa } from './nome-da-pessoa'

describe('validarNomeDaPessoa', () => {
  it('aceita um nome comum como está', () => {
    expect(validarNomeDaPessoa('Daniel Varela')).toEqual({ ok: true, nome: 'Daniel Varela' })
  })

  it('tira espaço das pontas e junta espaço repetido no meio', () => {
    expect(validarNomeDaPessoa('  Ana   Paula \t')).toEqual({ ok: true, nome: 'Ana Paula' })
  })

  it('recusa vazio e só espaço', () => {
    expect(validarNomeDaPessoa('')).toEqual({ ok: false, erro: 'digite o seu nome' })
    expect(validarNomeDaPessoa('   ')).toEqual({ ok: false, erro: 'digite o seu nome' })
  })

  it('aceita até o máximo e recusa um a mais', () => {
    expect(validarNomeDaPessoa('a'.repeat(NOME_MAXIMO)).ok).toBe(true)
    expect(validarNomeDaPessoa('a'.repeat(NOME_MAXIMO + 1)).ok).toBe(false)
  })

  it('conta o tamanho DEPOIS de limpar os espaços', () => {
    expect(validarNomeDaPessoa(`  ${'a'.repeat(NOME_MAXIMO)}  `).ok).toBe(true)
  })

  it('aceita acento e apóstrofo', () => {
    expect(validarNomeDaPessoa("João D'Ávila")).toEqual({ ok: true, nome: "João D'Ávila" })
  })
})
