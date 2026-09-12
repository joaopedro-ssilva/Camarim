import { describe, expect, it } from 'vitest'
import type { DataISO } from '@/lib/dates'
import { descreverVigencia, vencimentoNoMes, vigenteNoMes } from './recorrente'

const custo = (
  inicio: string,
  fim: string | null = null,
  ativo = true,
): { vigenciaInicio: DataISO; vigenciaFim: DataISO | null; ativo: boolean } => ({
  vigenciaInicio: inicio as DataISO,
  vigenciaFim: fim === null ? null : (fim as DataISO),
  ativo,
})

describe('vigenteNoMes', () => {
  it('vale no mês em que começou, mesmo começando no fim dele', () => {
    expect(vigenteNoMes(custo('2026-03-31'), 2026, 3)).toBe(true)
  })

  it('não vale no mês anterior ao começo', () => {
    expect(vigenteNoMes(custo('2026-03-01'), 2026, 2)).toBe(false)
  })

  it('vale indefinidamente quando não tem fim', () => {
    expect(vigenteNoMes(custo('2026-03-01'), 2030, 12)).toBe(true)
  })

  it('vale no mês em que termina, mesmo terminando no dia 1', () => {
    expect(vigenteNoMes(custo('2026-01-01', '2026-08-01'), 2026, 8)).toBe(true)
  })

  it('não vale no mês seguinte ao fim', () => {
    expect(vigenteNoMes(custo('2026-01-01', '2026-08-31'), 2026, 9)).toBe(false)
  })

  it('custo inativo nunca entra, mesmo dentro da vigência', () => {
    expect(vigenteNoMes(custo('2026-01-01', null, false), 2026, 6)).toBe(false)
  })

  it('vigência de um mês só vale nesse mês e em nenhum outro', () => {
    const umMes = custo('2026-05-01', '2026-05-31')
    expect(vigenteNoMes(umMes, 2026, 4)).toBe(false)
    expect(vigenteNoMes(umMes, 2026, 5)).toBe(true)
    expect(vigenteNoMes(umMes, 2026, 6)).toBe(false)
  })

  it('atravessa a virada do ano', () => {
    const custoAnual = custo('2025-11-01', '2026-02-28')
    expect(vigenteNoMes(custoAnual, 2025, 12)).toBe(true)
    expect(vigenteNoMes(custoAnual, 2026, 1)).toBe(true)
    expect(vigenteNoMes(custoAnual, 2026, 3)).toBe(false)
  })
})

describe('vencimentoNoMes', () => {
  it('devolve o dia pedido quando ele existe no mês', () => {
    expect(vencimentoNoMes(10, 2026, 3)).toBe('2026-03-10')
  })

  it('dia 31 em mês de 30 cai no último dia, sem vazar para o mês seguinte', () => {
    expect(vencimentoNoMes(31, 2026, 4)).toBe('2026-04-30')
  })

  it('dia 31 em fevereiro cai no último dia de fevereiro', () => {
    expect(vencimentoNoMes(31, 2026, 2)).toBe('2026-02-28')
  })

  it('respeita ano bissexto', () => {
    expect(vencimentoNoMes(30, 2028, 2)).toBe('2028-02-29')
  })

  it('sem dia de vencimento devolve null', () => {
    expect(vencimentoNoMes(null, 2026, 3)).toBeNull()
  })
})

describe('descreverVigencia', () => {
  it('sem fim, diz desde quando', () => {
    expect(descreverVigencia('2026-03-01' as DataISO, null)).toBe('Desde 03/2026')
  })

  it('com fim, diz o intervalo', () => {
    expect(descreverVigencia('2026-03-01' as DataISO, '2026-08-31' as DataISO)).toBe(
      '03/2026 a 08/2026',
    )
  })
})
