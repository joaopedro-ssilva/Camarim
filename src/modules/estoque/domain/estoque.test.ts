import { describe, expect, it } from 'vitest'
import {
  comUnidade,
  consumoDaFesta,
  diferencaDaContagem,
  estaAbaixoDoMinimo,
  quantidadeComSinal,
  saldoDepoisDaFolha,
  situacaoDoItem,
  valorParado,
} from './estoque'

describe('quantidadeComSinal', () => {
  it('entrada soma, saída subtrai', () => {
    expect(quantidadeComSinal('compra', 12)).toBe(12)
    expect(quantidadeComSinal('sobra', 3)).toBe(3)
    expect(quantidadeComSinal('uso', 12)).toBe(-12)
    expect(quantidadeComSinal('perda', 1)).toBe(-1)
  })
})

describe('diferencaDaContagem', () => {
  it('é o contado menos o saldo, para os dois lados', () => {
    expect(diferencaDaContagem(14, 12)).toBe(-2)
    expect(diferencaDaContagem(14, 20)).toBe(6)
    expect(diferencaDaContagem(14, 14)).toBe(0)
  })
})

describe('saldoDepoisDaFolha', () => {
  it('primeira vez: tira o levado e devolve o que sobrou', () => {
    expect(saldoDepoisDaFolha(20, { levado: 0, sobrou: 0 }, { levado: 12, sobrou: 3 })).toBe(11)
  })

  it('salvar a mesma folha de novo não muda o saldo', () => {
    expect(saldoDepoisDaFolha(11, { levado: 12, sobrou: 3 }, { levado: 12, sobrou: 3 })).toBe(11)
  })

  it('corrigir a folha desfaz o valor antigo antes de aplicar o novo', () => {
    expect(saldoDepoisDaFolha(11, { levado: 12, sobrou: 3 }, { levado: 10, sobrou: 5 })).toBe(15)
    expect(saldoDepoisDaFolha(11, { levado: 12, sobrou: 3 }, { levado: 0, sobrou: 0 })).toBe(20)
  })
})

describe('consumoDaFesta', () => {
  it('é o levado menos o que voltou', () => {
    expect(consumoDaFesta(12, 3)).toBe(9)
    expect(consumoDaFesta(12, 12)).toBe(0)
  })

  it('sem levado, ou com mais sobra que levado, não inventa número', () => {
    expect(consumoDaFesta(0, 4)).toBeNull()
    expect(consumoDaFesta(3, 5)).toBeNull()
  })
})

describe('situação do item', () => {
  it('sem estoque, abaixo do mínimo ou em dia', () => {
    expect(situacaoDoItem(0, 5)).toBe('sem_estoque')
    expect(situacaoDoItem(4, 5)).toBe('abaixo')
    expect(situacaoDoItem(5, 5)).toBe('ok')
    expect(situacaoDoItem(1, null)).toBe('ok')
  })

  it('só avisa de mínimo quem definiu um', () => {
    expect(estaAbaixoDoMinimo(0, null)).toBe(false)
    expect(estaAbaixoDoMinimo(0, 0)).toBe(false)
    expect(estaAbaixoDoMinimo(2, 3)).toBe(true)
    expect(estaAbaixoDoMinimo(3, 3)).toBe(false)
  })
})

describe('valorParado', () => {
  it('soma quantidade × preço, em centavos, e ignora o que não tem preço ou saldo', () => {
    expect(
      valorParado([
        { saldo: 3, custoReferenciaCentavos: 8990 },
        { saldo: 10, custoReferenciaCentavos: null },
        { saldo: 0, custoReferenciaCentavos: 5000 },
      ]),
    ).toBe(26_970)
  })
})

describe('comUnidade', () => {
  it('concorda em número', () => {
    expect(comUnidade(1, 'garrafa')).toBe('1 garrafa')
    expect(comUnidade(14, 'garrafa')).toBe('14 garrafas')
    expect(comUnidade(0, 'fardo')).toBe('0 fardos')
    expect(comUnidade(1200, 'lata')).toBe('1.200 latas')
  })
})
