import { describe, expect, it } from 'vitest'
import {
  competenciasACobrar,
  competenciaValida,
  pagamentoQuitaOMes,
  primeiroMesCobrado,
  situacaoDoMes,
  vencimentoDaCompetencia,
} from './competencia'

const aluguel = {
  ativo: true,
  valorCentavos: 200_000,
  diaVencimento: 10,
  vigenciaInicio: '2025-01-15',
  vigenciaFim: null,
  pagarDesde: '2026-09-01',
}

describe('primeiroMesCobrado', () => {
  it('custo antigo cadastrado hoje não cobra o passado', () => {
    expect(primeiroMesCobrado('2025-01-15', '2026-11-22')).toBe('2026-11-01')
  })

  it('custo que só começa depois cobra a partir de quando começa', () => {
    expect(primeiroMesCobrado('2027-02-10', '2026-11-22')).toBe('2027-02-01')
  })
})

describe('competenciasACobrar', () => {
  it('vai do primeiro mês cobrado até o mês corrente', () => {
    expect(competenciasACobrar(aluguel, '2026-11-15')).toEqual([
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
    ])
  })

  it('o mês seguinte entra quando vence em até sete dias', () => {
    const noFim = { ...aluguel, diaVencimento: 3, pagarDesde: '2026-11-01' }
    expect(competenciasACobrar(noFim, '2026-11-20')).toEqual(['2026-11-01'])
    expect(competenciasACobrar(noFim, '2026-11-27')).toEqual(['2026-11-01', '2026-12-01'])
  })

  it('sem dia de vencimento, o mês seguinte espera virar', () => {
    const semDia = { ...aluguel, diaVencimento: null, pagarDesde: '2026-11-01' }
    expect(competenciasACobrar(semDia, '2026-11-30')).toEqual(['2026-11-01'])
  })

  it('atravessa a virada do ano', () => {
    const virada = { ...aluguel, pagarDesde: '2026-12-01' }
    expect(competenciasACobrar(virada, '2027-01-05')).toEqual(['2026-12-01', '2027-01-01'])
  })

  it('para no fim da vigência', () => {
    const encerrado = { ...aluguel, vigenciaFim: '2026-10-20' }
    expect(competenciasACobrar(encerrado, '2026-11-15')).toEqual(['2026-09-01', '2026-10-01'])
  })

  it('custo inativo não cobra nada', () => {
    expect(competenciasACobrar({ ...aluguel, ativo: false }, '2026-11-15')).toEqual([])
  })

  it('custo que ainda não começou não cobra nada', () => {
    const futuro = { ...aluguel, vigenciaInicio: '2027-03-01', pagarDesde: '2027-03-01' }
    expect(competenciasACobrar(futuro, '2026-11-15')).toEqual([])
  })
})

describe('situacaoDoMes', () => {
  it('sem pagamento, está inteiro em aberto', () => {
    expect(situacaoDoMes(200_000, [])).toEqual({
      pagoCentavos: 0,
      emAbertoCentavos: 200_000,
      quitado: false,
      dispensado: false,
    })
  })

  it('parcial desconta do aberto', () => {
    const mes = situacaoDoMes(200_000, [{ valorCentavos: 50_000, quita: false }])
    expect(mes.emAbertoCentavos).toBe(150_000)
    expect(mes.quitado).toBe(false)
  })

  it('aumento depois de pago não reabre o mês', () => {
    const mes = situacaoDoMes(250_000, [{ valorCentavos: 200_000, quita: true }])
    expect(mes.quitado).toBe(true)
    expect(mes.emAbertoCentavos).toBe(0)
  })

  it('mês dispensado encerra sem dinheiro', () => {
    const mes = situacaoDoMes(200_000, [{ valorCentavos: 0, quita: true }])
    expect(mes.dispensado).toBe(true)
    expect(mes.pagoCentavos).toBe(0)
  })
})

describe('pagamentoQuitaOMes', () => {
  it('o segundo parcial que completa o valor quita', () => {
    expect(pagamentoQuitaOMes(200_000, 0, 100_000, false)).toBe(false)
    expect(pagamentoQuitaOMes(200_000, 100_000, 100_000, false)).toBe(true)
  })
})

describe('vencimentoDaCompetencia', () => {
  it('dia 31 em fevereiro cai no último dia', () => {
    expect(vencimentoDaCompetencia(31, '2027-02-01')).toBe('2027-02-28')
  })

  it('sem dia, sem vencimento', () => {
    expect(vencimentoDaCompetencia(null, '2026-11-01')).toBeNull()
  })
})

describe('competenciaValida', () => {
  it('só aceita primeiro dia de mês dentro da vigência', () => {
    expect(competenciaValida(aluguel, '2026-11-01')).toBe(true)
    expect(competenciaValida(aluguel, '2026-11-15')).toBe(false)
    expect(competenciaValida(aluguel, '2024-12-01')).toBe(false)
  })
})
