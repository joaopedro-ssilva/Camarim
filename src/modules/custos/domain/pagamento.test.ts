import { describe, expect, it } from 'vitest'
import { devidoDaConta, devidoDoPercentual, pagamentoQuita, restanteDaConta } from './pagamento'

const fixo = { tipoValor: 'fixo' as const, valorOrcadoCentavos: 100_000, valorRealizadoCentavos: null }
const percentual = { tipoValor: 'percentual' as const, valorOrcadoCentavos: 0, valorRealizadoCentavos: null }

describe('devidoDaConta', () => {
  it('usa o valor final quando existe, e o previsto antes dele', () => {
    expect(devidoDaConta(fixo)).toBe(100_000)
    expect(devidoDaConta({ ...fixo, valorRealizadoCentavos: 120_000 })).toBe(120_000)
  })

  it('valor final zero é zero, e não "cai" no previsto', () => {
    expect(devidoDaConta({ ...fixo, valorRealizadoCentavos: 0 })).toBe(0)
  })

  it('percentual não tem devido no servidor', () => {
    expect(devidoDaConta(percentual)).toBeNull()
  })
})

describe('devidoDoPercentual', () => {
  it('usa a receita realizada quando há apuração', () => {
    expect(devidoDoPercentual(1000, 200_000, 500_000)).toBe(20_000)
  })

  it('antes da apuração, usa a prevista', () => {
    expect(devidoDoPercentual(1000, 0, 500_000)).toBe(50_000)
  })

  it('sem receita nenhuma, não deve nada', () => {
    expect(devidoDoPercentual(1000, 0, 0)).toBe(0)
  })
})

describe('restanteDaConta', () => {
  it('desconta o que já foi pago e não fica negativo', () => {
    expect(restanteDaConta(fixo, 40_000)).toBe(60_000)
    expect(restanteDaConta(fixo, 150_000)).toBe(0)
  })

  it('percentual continua desconhecido', () => {
    expect(restanteDaConta(percentual, 10_000)).toBeNull()
  })
})

describe('pagamentoQuita', () => {
  it('dois parciais que somam o devido quitam, mesmo sem a tela pedir', () => {
    expect(pagamentoQuita(fixo, 0, 50_000, false)).toBe(false)
    expect(pagamentoQuita(fixo, 50_000, 50_000, false)).toBe(true)
  })

  it('pagar a mais também quita', () => {
    expect(pagamentoQuita(fixo, 50_000, 60_000, false)).toBe(true)
  })

  it('no percentual só quita quando a tela diz', () => {
    expect(pagamentoQuita(percentual, 0, 999_999, false)).toBe(false)
    expect(pagamentoQuita(percentual, 0, 10, true)).toBe(true)
  })
})
