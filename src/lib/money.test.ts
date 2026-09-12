import { describe, expect, it } from 'vitest'
import {
  aplicarBps,
  bpsDePercentual,
  centavosDeTexto,
  dividirPor,
  formatarBRL,
  multiplicarPor,
  percentualDeBps,
  razaoEmBps,
  somar,
  somarLista,
  subtrair,
  textoDeCentavos,
} from './money'

describe('somar e subtrair', () => {
  it('ignora null e undefined em vez de virar NaN', () => {
    expect(somar(100, null, 250, undefined)).toBe(350)
    expect(somarLista([null, undefined, 1])).toBe(1)
    expect(somarLista([])).toBe(0)
  })

  it('recusa valor fracionário, que é dinheiro em float disfarçado', () => {
    expect(() => somar(10.5)).toThrow(/inteiro em centavos/)
    expect(() => subtrair(1, 0.1)).toThrow(/inteiro em centavos/)
  })

  it('aceita negativo, porque resultado de evento pode ser negativo', () => {
    expect(subtrair(1000, 2500)).toBe(-1500)
  })
})

describe('aplicarBps', () => {
  it('aplica percentual inteiro', () => {
    expect(aplicarBps(100_000, 1000)).toBe(10_000) // 10% de R$ 1.000
    expect(aplicarBps(100_000, 0)).toBe(0)
  })

  it('arredonda meio para cima em valor absoluto', () => {
    // 1% de 50 centavos = 0,5 centavo -> 1
    expect(aplicarBps(50, 100)).toBe(1)
    // 1% de 49 centavos = 0,49 -> 0
    expect(aplicarBps(49, 100)).toBe(0)
    // negativo arredonda para longe do zero, simetricamente
    expect(aplicarBps(-50, 100)).toBe(-1)
  })

  it('não perde precisão em valor alto, onde float quebraria', () => {
    // R$ 90.000.000,00 = 9.000.000.000 centavos. Multiplicado por 1000 bps
    // passa de 2^53 antes da divisão; com BigInt, o resultado é exato.
    expect(aplicarBps(9_000_000_000, 1000)).toBe(900_000_000)
  })

  it('percentual de 100% devolve o próprio valor', () => {
    expect(aplicarBps(123_456, 10_000)).toBe(123_456)
  })
})

describe('bpsDePercentual e percentualDeBps', () => {
  it('lê a coluna numeric(5,2) como o Postgres devolve', () => {
    expect(bpsDePercentual('10.00')).toBe(1000)
    expect(bpsDePercentual('0.00')).toBe(0)
    expect(bpsDePercentual('7.50')).toBe(750)
    expect(bpsDePercentual('100.00')).toBe(10_000)
  })

  it('aceita o que o usuário digita, com vírgula e sem casas', () => {
    expect(bpsDePercentual('10')).toBe(1000)
    expect(bpsDePercentual('10,5')).toBe(1050)
    expect(bpsDePercentual('0,01')).toBe(1)
  })

  it('trata null, undefined e vazio como zero', () => {
    expect(bpsDePercentual(null)).toBe(0)
    expect(bpsDePercentual(undefined)).toBe(0)
    expect(bpsDePercentual('')).toBe(0)
  })

  it('recusa lixo em vez de silenciosamente virar zero', () => {
    expect(() => bpsDePercentual('dez por cento')).toThrow(/percentual inválido/)
    expect(() => bpsDePercentual('10.999')).toThrow(/percentual inválido/)
  })

  it('faz a volta sem perder nada', () => {
    for (const texto of ['0.00', '5.25', '10.00', '33.33', '100.00']) {
      expect(percentualDeBps(bpsDePercentual(texto))).toBe(texto)
    }
  })
})

describe('razaoEmBps', () => {
  it('calcula margem em pontos-base', () => {
    expect(razaoEmBps(25_000, 100_000)).toBe(2500) // 25%
    expect(razaoEmBps(-5_000, 100_000)).toBe(-500) // -5%
  })

  it('devolve zero quando a base é zero, como manda a especificação', () => {
    expect(razaoEmBps(1234, 0)).toBe(0)
  })
})

describe('dividirPor e multiplicarPor', () => {
  it('calcula ticket médio com arredondamento', () => {
    expect(dividirPor(100_000, 3)).toBe(33_333)
    // R$ 100,00 divididos por 8 pagantes = R$ 12,50
    expect(dividirPor(10_000, 8)).toBe(1250)
    // R$ 10,00 por 3 pagantes = 333,33... -> arredonda para 333
    expect(dividirPor(1_000, 3)).toBe(333)
  })

  it('devolve zero para divisor não positivo, sem explodir', () => {
    expect(dividirPor(100_000, 0)).toBe(0)
    expect(dividirPor(100_000, -3)).toBe(0)
  })

  it('multiplica por quantidade inteira', () => {
    expect(multiplicarPor(5_000, 120)).toBe(600_000)
  })
})

describe('centavosDeTexto', () => {
  it('lê os formatos que o brasileiro digita', () => {
    expect(centavosDeTexto('1.234,56')).toBe(123_456)
    expect(centavosDeTexto('1234,56')).toBe(123_456)
    expect(centavosDeTexto('1234.56')).toBe(123_456)
    expect(centavosDeTexto('R$ 1.234,56')).toBe(123_456)
    expect(centavosDeTexto('-500,00')).toBe(-50_000)
  })

  it('entende 1234 como mil duzentos e trinta e quatro reais', () => {
    expect(centavosDeTexto('1234')).toBe(123_400)
    expect(centavosDeTexto('1.234')).toBe(123_400)
  })

  it('completa a segunda casa decimal', () => {
    expect(centavosDeTexto('10,5')).toBe(1050)
  })

  it('distingue vazio de zero', () => {
    expect(centavosDeTexto('')).toBeNull()
    expect(centavosDeTexto(null)).toBeNull()
    expect(centavosDeTexto('   ')).toBeNull()
    expect(centavosDeTexto('0')).toBe(0)
    expect(centavosDeTexto('0,00')).toBe(0)
  })

  it('devolve null para o que não é número', () => {
    expect(centavosDeTexto('abc')).toBeNull()
    expect(centavosDeTexto('-')).toBeNull()
  })
})

describe('formatação', () => {
  it('formata em real brasileiro', () => {
    // O separador do Intl é espaço estreito não quebrável, não espaço comum.
    expect(formatarBRL(123_456).replace(/ /g, ' ')).toBe('R$ 1.234,56')
    expect(formatarBRL(-50_00).replace(/ /g, ' ')).toBe('-R$ 50,00')
  })

  it('mostra travessão para valor não preenchido, que não é zero', () => {
    expect(formatarBRL(null)).toBe('—')
    expect(formatarBRL(0).replace(/ /g, ' ')).toBe('R$ 0,00')
  })

  it('faz a volta do texto editável de campo de dinheiro', () => {
    for (const centavos of [0, 5, 99, 100, 123_456, -4200]) {
      expect(centavosDeTexto(textoDeCentavos(centavos))).toBe(centavos)
    }
    expect(textoDeCentavos(null)).toBe('')
  })
})
