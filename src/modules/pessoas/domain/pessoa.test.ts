import { describe, expect, it } from 'vitest'
import {
  combinaComBusca,
  dadosAnonimizados,
  formatarTelefone,
  normalizarBusca,
  normalizarInstagram,
  normalizarTelefone,
  ordenarTipos,
  rotularTipos,
  urlDoInstagram,
} from './pessoa'

describe('telefone', () => {
  it('guarda só os dígitos, venha como vier', () => {
    expect(normalizarTelefone('(11) 99999-8888')).toBe('11999998888')
    expect(normalizarTelefone('11 99999 8888')).toBe('11999998888')
    expect(normalizarTelefone('11999998888')).toBe('11999998888')
  })

  it('remove o DDI 55 para o mesmo número não virar dois', () => {
    expect(normalizarTelefone('+55 11 99999-8888')).toBe('11999998888')
    expect(normalizarTelefone('5511999998888')).toBe('11999998888')
  })

  it('não confunde um fixo de 10 dígitos com DDI', () => {
    expect(normalizarTelefone('(11) 5555-8888')).toBe('1155558888')
  })

  it('trata vazio como ausência', () => {
    expect(normalizarTelefone('')).toBeNull()
    expect(normalizarTelefone(null)).toBeNull()
    expect(normalizarTelefone('---')).toBeNull()
  })

  it('formata celular e fixo', () => {
    expect(formatarTelefone('11999998888')).toBe('(11) 99999-8888')
    expect(formatarTelefone('1155558888')).toBe('(11) 5555-8888')
    expect(formatarTelefone(null)).toBe('—')
  })

  it('devolve o cru quando não reconhece o formato', () => {
    expect(formatarTelefone('123')).toBe('123')
  })
})

describe('instagram', () => {
  it('aceita as quatro formas que as pessoas colam', () => {
    expect(normalizarInstagram('@fulano')).toBe('fulano')
    expect(normalizarInstagram('fulano')).toBe('fulano')
    expect(normalizarInstagram('instagram.com/fulano')).toBe('fulano')
    expect(normalizarInstagram('https://www.instagram.com/fulano/')).toBe('fulano')
  })

  it('descarta query e âncora que vêm junto do compartilhar', () => {
    expect(normalizarInstagram('https://instagram.com/fulano?igshid=abc')).toBe('fulano')
  })

  it('trata vazio como ausência', () => {
    expect(normalizarInstagram('')).toBeNull()
    expect(normalizarInstagram('@')).toBeNull()
    expect(normalizarInstagram(null)).toBeNull()
  })

  it('monta a URL só quando há handle', () => {
    expect(urlDoInstagram('fulano')).toBe('https://instagram.com/fulano')
    expect(urlDoInstagram(null)).toBeNull()
  })
})

describe('tipos', () => {
  it('ordena numa sequência estável para a coluna não dançar', () => {
    expect(ordenarTipos(['fornecedor', 'dj'])).toEqual(['dj', 'fornecedor'])
    expect(ordenarTipos(['outro', 'equipe', 'dj'])).toEqual(['dj', 'equipe', 'outro'])
  })

  it('descarta valor desconhecido e repetido', () => {
    expect(ordenarTipos(['dj', 'dj', 'astronauta'])).toEqual(['dj'])
  })

  it('rotula em português', () => {
    expect(rotularTipos(['dj', 'fornecedor'])).toBe('DJ · Fornecedor')
    expect(rotularTipos([])).toBe('—')
  })
})

describe('busca local', () => {
  it('ignora acento e caixa', () => {
    expect(normalizarBusca('José Antônio')).toBe('jose antonio')
  })

  const pessoa = { nome: 'José da Silva', instagram: 'josedj', telefone: '11999998888' }

  it('acha por nome sem acento', () => {
    expect(combinaComBusca(pessoa, 'jose')).toBe(true)
    expect(combinaComBusca(pessoa, 'SILVA')).toBe(true)
  })

  it('acha por instagram', () => {
    expect(combinaComBusca(pessoa, 'josedj')).toBe(true)
  })

  it('acha por trecho de telefone com quatro dígitos ou mais', () => {
    expect(combinaComBusca(pessoa, '9999')).toBe(true)
    expect(combinaComBusca(pessoa, '(11) 99999')).toBe(true)
    // Menos de quatro dígitos daria falso positivo em quase todo mundo.
    expect(combinaComBusca(pessoa, '11')).toBe(false)
  })

  it('busca vazia devolve todo mundo', () => {
    expect(combinaComBusca(pessoa, '')).toBe(true)
    expect(combinaComBusca(pessoa, '   ')).toBe(true)
  })

  it('não acha o que não existe', () => {
    expect(combinaComBusca(pessoa, 'maria')).toBe(false)
  })
})

describe('anonimização por LGPD', () => {
  it('zera todo dado pessoal, não apenas oculta', () => {
    const anonima = dadosAnonimizados()
    expect(anonima.telefone).toBeNull()
    expect(anonima.email).toBeNull()
    expect(anonima.instagram).toBeNull()
    expect(anonima.chavePix).toBeNull()
    expect(anonima.observacoes).toBeNull()
    expect(anonima.valorPadraoCentavos).toBeNull()
  })

  it('deixa a pessoa inativa e sem nome identificável', () => {
    const anonima = dadosAnonimizados()
    expect(anonima.ativo).toBe(false)
    expect(anonima.nome).toBe('pessoa removida')
  })
})
