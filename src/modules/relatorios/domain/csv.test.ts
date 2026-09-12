import { describe, expect, it } from 'vitest'
import { BOM, dataParaCsv, escapar, montarCsv, nomeDeArquivo, valorParaCsv } from './csv'

describe('escapar', () => {
  it('deixa em paz o texto simples', () => {
    expect(escapar('cachê')).toBe('cachê')
  })

  it('envolve em aspas quando há ponto e vírgula', () => {
    expect(escapar('som; luz')).toBe('"som; luz"')
  })

  it('duplica aspas internas', () => {
    expect(escapar('DJ "Noronha"')).toBe('"DJ ""Noronha"""')
  })

  it('envolve quando há quebra de linha', () => {
    expect(escapar('linha1\nlinha2')).toBe('"linha1\nlinha2"')
  })

  it('nulo e indefinido viram campo vazio, não a palavra null', () => {
    expect(escapar(null)).toBe('')
    expect(escapar(undefined)).toBe('')
  })

  it('número vira texto sem aspas', () => {
    expect(escapar(42)).toBe('42')
  })
})

describe('montarCsv', () => {
  it('começa com BOM, para o Excel reconhecer UTF-8', () => {
    expect(montarCsv([['a']]).startsWith(BOM)).toBe(true)
  })

  it('separa por ponto e vírgula', () => {
    expect(montarCsv([['a', 'b', 'c']])).toBe(`${BOM}a;b;c\r\n`)
  })

  it('separa linhas com CRLF', () => {
    expect(montarCsv([['a'], ['b']])).toBe(`${BOM}a\r\nb\r\n`)
  })

  it('escapa cada campo na montagem', () => {
    expect(montarCsv([['som; luz', 'ok']])).toBe(`${BOM}"som; luz";ok\r\n`)
  })
})

describe('valorParaCsv', () => {
  it('formata com milhar e vírgula decimal', () => {
    expect(valorParaCsv(123_456)).toBe('1.234,56')
  })

  it('não põe símbolo de moeda, senão a célula vira texto', () => {
    expect(valorParaCsv(50_00)).not.toContain('R$')
  })

  it('mantém os dois dígitos dos centavos', () => {
    expect(valorParaCsv(1_05)).toBe('1,05')
    expect(valorParaCsv(1_00)).toBe('1,00')
  })

  it('zero', () => {
    expect(valorParaCsv(0)).toBe('0,00')
  })

  it('negativo mantém o sinal antes do número', () => {
    expect(valorParaCsv(-123_456)).toBe('-1.234,56')
  })

  it('milhão tem dois pontos de milhar', () => {
    expect(valorParaCsv(1_234_567_89)).toBe('1.234.567,89')
  })
})

describe('nomeDeArquivo', () => {
  it('tira acento e troca espaço por hífen', () => {
    expect(nomeDeArquivo('Sexta Baile · edição 15', '2026-09-17')).toBe(
      'sexta-baile-edicao-15-2026-09-17.csv',
    )
  })

  it('remove caractere que o sistema de arquivos recusa', () => {
    expect(nomeDeArquivo('Festa 12/09: a volta', '2026-09-12')).toBe(
      'festa-12-09-a-volta-2026-09-12.csv',
    )
  })

  it('nome que vira vazio cai no padrão', () => {
    expect(nomeDeArquivo('///', '2026-09-12')).toBe('evento-2026-09-12.csv')
  })
})

describe('dataParaCsv', () => {
  it('inverte para o formato que o Excel pt-BR entende como data', () => {
    expect(dataParaCsv('2026-09-17')).toBe('17/09/2026')
  })

  it('texto que não é data ISO passa intacto, sem quebrar a linha', () => {
    expect(dataParaCsv('sem data')).toBe('sem data')
  })
})
