import { describe, expect, it } from 'vitest'
import {
  aguardandoRecebimento,
  situacaoDoRecebimento,
  totalAReceberDaFesta,
  valorAReceber,
} from './recebimento'

const base = {
  valorPrevistoCentavos: 100_000,
  valorRealizadoCentavos: null,
  recebeEm: null,
  recebidoEm: null,
}

describe('situacaoDoRecebimento', () => {
  const hoje = '2026-11-22'

  it('sem prazo é o caso comum, e não entra na fila', () => {
    expect(situacaoDoRecebimento(base, hoje)).toBe('sem-prazo')
    expect(aguardandoRecebimento(base)).toBe(false)
  })

  it('com prazo futuro ou de hoje, aguarda', () => {
    expect(situacaoDoRecebimento({ ...base, recebeEm: '2026-12-14' }, hoje)).toBe('aguardando')
    expect(situacaoDoRecebimento({ ...base, recebeEm: hoje }, hoje)).toBe('aguardando')
  })

  it('prazo vencido sem cair é atraso', () => {
    expect(situacaoDoRecebimento({ ...base, recebeEm: '2026-11-21' }, hoje)).toBe('atrasado')
  })

  it('caiu encerra, mesmo com o prazo vencido', () => {
    const linha = { ...base, recebeEm: '2026-11-01', recebidoEm: '2026-11-05' }
    expect(situacaoDoRecebimento(linha, hoje)).toBe('caiu')
    expect(aguardandoRecebimento(linha)).toBe(false)
  })
})

describe('valorAReceber', () => {
  it('usa o que a festa fez, e o previsto antes disso', () => {
    expect(valorAReceber(base)).toBe(100_000)
    expect(valorAReceber({ ...base, valorRealizadoCentavos: 80_000 })).toBe(80_000)
  })
})

describe('totalAReceberDaFesta', () => {
  it('repasse vendido e não caído continua a receber', () => {
    const repasse = { ...base, valorRealizadoCentavos: 100_000, recebeEm: '2026-12-14' }
    expect(totalAReceberDaFesta([repasse])).toBe(100_000)
  })

  it('não conta duas vezes o que tem prazo e ainda não foi vendido', () => {
    expect(totalAReceberDaFesta([{ ...base, recebeEm: '2026-12-14' }])).toBe(100_000)
  })

  it('o que caiu sai do total', () => {
    const caiu = {
      ...base,
      valorRealizadoCentavos: 100_000,
      recebeEm: '2026-11-01',
      recebidoEm: '2026-11-02',
    }
    expect(totalAReceberDaFesta([caiu])).toBe(0)
  })
})
