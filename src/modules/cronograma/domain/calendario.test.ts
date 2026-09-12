import { describe, expect, it } from 'vitest'
import type { DataISO } from '@/lib/dates'
import {
  deslocamentoEntre,
  diasAteOEvento,
  gradeDaCampanha,
  gradeDoMes,
} from './calendario'

const d = (texto: string) => texto as DataISO

describe('gradeDoMes', () => {
  it('sempre devolve semanas inteiras', () => {
    for (const mes of [1, 2, 5, 9, 12]) {
      const grade = gradeDoMes(2026, mes, d('2026-01-01'), d('2026-12-31'))
      expect(grade.length % 7).toBe(0)
    }
  })

  it('começa no domingo e termina no sábado', () => {
    // Setembro de 2026 começa numa terça: a grade abre no domingo dia 30/08.
    const grade = gradeDoMes(2026, 9, d('2026-09-01'), d('2026-09-30'))
    expect(grade[0]?.data).toBe('2026-08-30')
    expect(grade.at(-1)?.data).toBe('2026-10-03')
  })

  it('marca como de fora os dias que só fecham a semana', () => {
    const grade = gradeDoMes(2026, 9, d('2026-09-01'), d('2026-09-30'))
    expect(grade[0]?.doMes).toBe(false)
    expect(grade.find((dia) => dia.data === '2026-09-01')?.doMes).toBe(true)
    expect(grade.at(-1)?.doMes).toBe(false)
  })

  it('marca a janela da campanha, que é menor que o mês', () => {
    const grade = gradeDoMes(2026, 9, d('2026-09-10'), d('2026-09-18'))
    expect(grade.find((dia) => dia.data === '2026-09-09')?.naJanela).toBe(false)
    expect(grade.find((dia) => dia.data === '2026-09-10')?.naJanela).toBe(true)
    expect(grade.find((dia) => dia.data === '2026-09-18')?.naJanela).toBe(true)
    expect(grade.find((dia) => dia.data === '2026-09-19')?.naJanela).toBe(false)
  })

  it('cobre todos os dias do mês, sem buraco nem repetição', () => {
    const grade = gradeDoMes(2026, 2, d('2026-02-01'), d('2026-02-28'))
    const doMes = grade.filter((dia) => dia.doMes).map((dia) => dia.data)
    expect(doMes).toHaveLength(28)
    expect(new Set(doMes).size).toBe(28)
  })

  it('acerta fevereiro de ano bissexto', () => {
    const grade = gradeDoMes(2028, 2, d('2028-02-01'), d('2028-02-29'))
    expect(grade.filter((dia) => dia.doMes)).toHaveLength(29)
  })
})

describe('gradeDaCampanha', () => {
  it('campanha dentro de um mês rende um mês só', () => {
    const meses = gradeDaCampanha(d('2026-09-05'), d('2026-09-20'))
    expect(meses).toHaveLength(1)
    expect(meses[0]).toMatchObject({ ano: 2026, mes: 9 })
  })

  it('campanha que atravessa a virada rende os dois meses', () => {
    const meses = gradeDaCampanha(d('2026-09-18'), d('2026-10-03'))
    expect(meses.map((m) => `${m.ano}-${m.mes}`)).toEqual(['2026-9', '2026-10'])
  })

  it('atravessa a virada do ano', () => {
    const meses = gradeDaCampanha(d('2026-12-20'), d('2027-01-10'))
    expect(meses.map((m) => `${m.ano}-${m.mes}`)).toEqual(['2026-12', '2027-1'])
  })

  it('fim antes do início não rende grade nenhuma', () => {
    expect(gradeDaCampanha(d('2026-09-20'), d('2026-09-05'))).toEqual([])
  })

  it('campanha de um dia só rende o mês desse dia', () => {
    const meses = gradeDaCampanha(d('2026-09-10'), d('2026-09-10'))
    expect(meses).toHaveLength(1)
    expect(meses[0]?.dias.filter((dia) => dia.naJanela)).toHaveLength(1)
  })
})

describe('deslocamentoEntre e diasAteOEvento', () => {
  it('deslocamento de uma semana', () => {
    expect(deslocamentoEntre(d('2026-09-10'), d('2026-09-17'))).toBe(7)
  })

  it('deslocamento para trás é negativo', () => {
    expect(deslocamentoEntre(d('2026-09-17'), d('2026-09-10'))).toBe(-7)
  })

  it('post antes do evento devolve dias positivos', () => {
    expect(diasAteOEvento(d('2026-09-10'), d('2026-09-17'))).toBe(7)
  })

  it('post depois do evento devolve negativo', () => {
    expect(diasAteOEvento(d('2026-09-18'), d('2026-09-17'))).toBe(-1)
  })

  it('atravessa a virada do mês sem errar a contagem', () => {
    expect(diasAteOEvento(d('2026-09-28'), d('2026-10-02'))).toBe(4)
  })
})
