import { describe, expect, it } from 'vitest'
import { atualizarCusto, registrarPagamento } from './schema'

/**
 * Contratos de entrada do custo.
 *
 * Este arquivo existe por causa de um bug que durou sete semanas. A regex da
 * data de `registrarPagamento` foi escrita como `/^d{4}-d{2}-d{2}$/` — sem as
 * barras invertidas. Ela aceitava só a letra "d" repetida, então TODA data real
 * era recusada como "data inválida", e o painel "Registrar pagamento" nunca
 * funcionou desde que nasceu (commit 5ad3398).
 *
 * Ninguém percebeu porque o sintoma era intermitente do ponto de vista de quem
 * usa: o botão "Pagar" da grade e o "Pagar selecionadas" vão por OUTRA rota
 * (PATCH com `statusPagamento`), que funciona. Só o painel com valor, data e
 * forma — o do pagamento parcial — falhava, sempre.
 *
 * Nenhum teste tocava este contrato. Agora toca.
 */
describe('registrarPagamento', () => {
  const valido = {
    valorCentavos: 120_000,
    dataPagamento: '2026-11-11',
    formaPagamento: 'pix' as const,
    quitar: true,
  }

  it('aceita uma data civil de verdade', () => {
    // O caso que o bug quebrava: a data que o próprio painel manda.
    expect(registrarPagamento.safeParse(valido).success).toBe(true)
  })

  it('aceita o primeiro e o último dia do ano', () => {
    for (const dataPagamento of ['2026-01-01', '2026-12-31']) {
      expect(registrarPagamento.safeParse({ ...valido, dataPagamento }).success).toBe(true)
    }
  })

  it('recusa a sequência de letras que a regex quebrada aceitava', () => {
    // Prova de que o teste pega o bug: com a regex antiga, ESTA passava e a
    // data real acima não.
    const resultado = registrarPagamento.safeParse({ ...valido, dataPagamento: 'dddd-dd-dd' })
    expect(resultado.success).toBe(false)
  })

  it('recusa data no formato brasileiro, que o banco não entende', () => {
    expect(registrarPagamento.safeParse({ ...valido, dataPagamento: '11/11/2026' }).success).toBe(
      false,
    )
  })

  it('recusa pagamento de valor zero', () => {
    expect(registrarPagamento.safeParse({ ...valido, valorCentavos: 0 }).success).toBe(false)
  })

  it('aceita pagamento parcial, sem quitar', () => {
    expect(
      registrarPagamento.safeParse({ ...valido, valorCentavos: 60_000, quitar: false }).success,
    ).toBe(true)
  })

  it('aceita forma de pagamento ausente', () => {
    const { formaPagamento: _semForma, ...semForma } = valido
    expect(registrarPagamento.safeParse(semForma).success).toBe(true)
  })
})

describe('atualizarCusto', () => {
  it('aceita data de vencimento real', () => {
    expect(atualizarCusto.safeParse({ dataVencimento: '2026-11-20' }).success).toBe(true)
  })

  it('recusa data de vencimento malformada', () => {
    expect(atualizarCusto.safeParse({ dataVencimento: 'amanhã' }).success).toBe(false)
  })
})
