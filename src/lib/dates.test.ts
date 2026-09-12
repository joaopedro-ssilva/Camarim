import { describe, expect, it } from 'vitest'
import {
  dataISODeInstante,
  diaDaSemana,
  diferencaEmDias,
  distanciaEmDias,
  formatarData,
  formatarDataCurta,
  formatarHora,
  formatarIntervaloEvento,
  formatarMesCurto,
  hojeISO,
  inicioDaSemana,
  intervaloDoMes,
  localParaUtc,
  somarDias,
  ultimoDiaDoMes,
  ultimosMeses,
  utcParaInputLocal,
  TIMEZONE_PADRAO,
} from './dates'

const SP = TIMEZONE_PADRAO

describe('conversão entre hora local e UTC', () => {
  it('grava em UTC a hora que o usuário digitou no fuso da organização', () => {
    // 22h de 12/09/2026 em São Paulo (UTC-3) é 01h de 13/09 em UTC.
    const instante = localParaUtc('2026-09-12T22:00', SP)
    expect(instante.toISOString()).toBe('2026-09-13T01:00:00.000Z')
  })

  it('faz a volta sem deslocar', () => {
    for (const local of ['2026-01-15T23:30', '2026-07-04T08:00', '2026-12-31T23:59']) {
      expect(utcParaInputLocal(localParaUtc(local, SP), SP)).toBe(local)
    }
  })

  it('funciona em fuso com horário de verão, não só no Brasil', () => {
    // Lisboa em julho está em UTC+1.
    const verao = localParaUtc('2026-07-15T12:00', 'Europe/Lisbon')
    expect(verao.toISOString()).toBe('2026-07-15T11:00:00.000Z')
    // Em janeiro, UTC+0.
    const inverno = localParaUtc('2026-01-15T12:00', 'Europe/Lisbon')
    expect(inverno.toISOString()).toBe('2026-01-15T12:00:00.000Z')
  })

  it('recusa data local malformada em vez de inventar um instante', () => {
    expect(() => localParaUtc('12/09/2026', SP)).toThrow(/data local inválida/)
  })
})

describe('virada de dia', () => {
  it('o dia civil de uma festa que termina de madrugada é o dia seguinte', () => {
    const fim = localParaUtc('2026-09-13T05:00', SP)
    expect(dataISODeInstante(fim, SP)).toBe('2026-09-13')
  })

  it('01h UTC ainda é o dia anterior em São Paulo', () => {
    const instante = new Date('2026-09-13T01:00:00.000Z')
    expect(dataISODeInstante(instante, SP)).toBe('2026-09-12')
  })

  it('deixa a travessia da meia-noite explícita no texto do evento', () => {
    const inicio = localParaUtc('2026-09-11T22:00', SP)
    const fim = localParaUtc('2026-09-12T05:00', SP)
    expect(formatarIntervaloEvento(inicio, fim, SP)).toBe('sex, 11 set 22h00 → sáb, 12 set 05h00')
  })

  it('evento no mesmo dia usa a forma curta', () => {
    const inicio = localParaUtc('2026-09-11T14:00', SP)
    const fim = localParaUtc('2026-09-11T20:00', SP)
    expect(formatarIntervaloEvento(inicio, fim, SP)).toBe('sex, 11 set · 14h00 às 20h00')
  })
})

describe('dia civil', () => {
  it('soma e subtrai dias atravessando mês e ano', () => {
    expect(somarDias('2026-09-30', 1)).toBe('2026-10-01')
    expect(somarDias('2026-01-01', -1)).toBe('2025-12-31')
    expect(somarDias('2026-09-12', 7)).toBe('2026-09-19')
  })

  it('lida com ano bissexto', () => {
    expect(somarDias('2028-02-28', 1)).toBe('2028-02-29')
    expect(ultimoDiaDoMes(2028, 2)).toBe('2028-02-29')
    expect(ultimoDiaDoMes(2026, 2)).toBe('2026-02-28')
  })

  it('calcula diferença em dias', () => {
    expect(diferencaEmDias('2026-09-12', '2026-09-19')).toBe(7)
    expect(diferencaEmDias('2026-09-19', '2026-09-12')).toBe(-7)
  })

  it('sabe o dia da semana e o domingo que abre a semana', () => {
    expect(diaDaSemana('2026-09-12')).toBe(6) // sábado
    expect(inicioDaSemana('2026-09-12')).toBe('2026-09-06')
    expect(inicioDaSemana('2026-09-06')).toBe('2026-09-06')
  })

  it('hoje respeita o fuso da organização', () => {
    // 02h UTC de 13/09 ainda é dia 12 em São Paulo.
    const madrugada = new Date('2026-09-13T02:00:00.000Z')
    expect(hojeISO(SP, madrugada)).toBe('2026-09-12')
    expect(hojeISO('UTC', madrugada)).toBe('2026-09-13')
  })
})

describe('intervalos de agregação', () => {
  it('o mês de setembro começa e termina na meia-noite local, não na UTC', () => {
    const { inicio, fim } = intervaloDoMes(2026, 9, SP)
    expect(inicio.toISOString()).toBe('2026-09-01T03:00:00.000Z')
    expect(fim.toISOString()).toBe('2026-10-01T03:00:00.000Z')
  })

  it('vira o ano corretamente em dezembro', () => {
    const { fim } = intervaloDoMes(2026, 12, SP)
    expect(fim.toISOString()).toBe('2027-01-01T03:00:00.000Z')
  })

  it('devolve os últimos doze meses em ordem cronológica', () => {
    const meses = ultimosMeses(12, SP, new Date('2026-09-15T12:00:00.000Z'))
    expect(meses).toHaveLength(12)
    expect(meses[0]).toEqual({ ano: 2025, mes: 10 })
    expect(meses[11]).toEqual({ ano: 2026, mes: 9 })
  })
})

describe('exibição', () => {
  it('formata data no padrão brasileiro', () => {
    expect(formatarData('2026-09-12')).toBe('12/09/2026')
    expect(formatarData(null)).toBe('—')
  })

  it('formata data curta com dia da semana', () => {
    expect(formatarDataCurta('2026-09-12')).toBe('sáb, 12 set')
    expect(formatarDataCurta('2026-09-11')).toBe('sex, 11 set')
  })

  it('formata hora sem dois-pontos, que se lê mais rápido na grade', () => {
    expect(formatarHora(localParaUtc('2026-09-12T22:00', SP), SP)).toBe('22h00')
    expect(formatarHora(localParaUtc('2026-09-13T00:30', SP), SP)).toBe('00h30')
  })

  it('formata mês curto para eixo de gráfico', () => {
    expect(formatarMesCurto(2026, 9)).toBe('set/26')
  })

  it('diz a distância em dias em português', () => {
    expect(distanciaEmDias('2026-09-12', '2026-09-12')).toBe('hoje')
    expect(distanciaEmDias('2026-09-13', '2026-09-12')).toBe('amanhã')
    expect(distanciaEmDias('2026-09-11', '2026-09-12')).toBe('ontem')
    expect(distanciaEmDias('2026-09-15', '2026-09-12')).toBe('em 3 dias')
    expect(distanciaEmDias('2026-09-09', '2026-09-12')).toBe('há 3 dias')
  })
})
