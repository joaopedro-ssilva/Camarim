import { describe, expect, it } from 'vitest'
import {
  apurarMes,
  calcularCenario,
  calcularPontoDeEquilibrio,
  calcularResultadoDoEvento,
  custoFixo,
  custoPercentual,
  margem,
  receitaBruta,
  receitaDeBilheteria,
  somaDosPercentuais,
  ticketMedio,
  type LinhaDeCusto,
  type LinhaDeReceita,
} from './calculos'

/** Atalhos para montar linha sem repetir campo em todo teste. */
function fixo(orcado: number, realizado: number | null = null): LinhaDeCusto {
  return {
    tipoValor: 'fixo',
    valorOrcadoCentavos: orcado,
    percentualBps: 0,
    valorRealizadoCentavos: realizado,
  }
}

function percentual(bps: number): LinhaDeCusto {
  return {
    tipoValor: 'percentual',
    valorOrcadoCentavos: 0,
    percentualBps: bps,
    valorRealizadoCentavos: null,
  }
}

function receita(
  previsto: number,
  realizado: number | null = null,
  ehBilheteria = false,
): LinhaDeReceita {
  return {
    ehBilheteria,
    valorPrevistoCentavos: previsto,
    valorRealizadoCentavos: realizado,
  }
}

describe('receita bruta', () => {
  it('soma o previsto no orçado e o realizado no realizado', () => {
    const receitas = [receita(100_000, 120_000), receita(50_000, 40_000)]
    expect(receitaBruta(receitas, 'orcado')).toBe(150_000)
    expect(receitaBruta(receitas, 'realizado')).toBe(160_000)
  })

  it('conta realizado nulo como zero no total', () => {
    const receitas = [receita(100_000, 120_000), receita(50_000, null)]
    expect(receitaBruta(receitas, 'realizado')).toBe(120_000)
  })

  it('devolve zero para evento sem receita', () => {
    expect(receitaBruta([], 'orcado')).toBe(0)
  })
})

describe('custos', () => {
  it('separa fixo de percentual', () => {
    const custos = [fixo(200_000, 210_000), percentual(1000), fixo(50_000)]
    expect(custoFixo(custos, 'orcado')).toBe(250_000)
    // A segunda linha fixa não tem realizado: conta como zero.
    expect(custoFixo(custos, 'realizado')).toBe(210_000)
  })

  it('calcula o percentual sobre a receita bruta do cenário', () => {
    const custos = [percentual(1000), percentual(500)] // 10% + 5%
    expect(custoPercentual(custos, 100_000)).toBe(15_000)
    expect(custoPercentual(custos, 0)).toBe(0)
  })

  it('soma os percentuais para o ponto de equilíbrio', () => {
    expect(somaDosPercentuais([percentual(1000), fixo(500), percentual(250)])).toBe(1250)
  })
})

describe('cenário completo', () => {
  it('fecha a conta do começo ao fim', () => {
    // Receita 10.000, imposto 5%, custo fixo 4.000, custo percentual 10%.
    const custos = [fixo(400_000), percentual(1000)]
    const receitas = [receita(1_000_000, null, true)]
    const cenario = calcularCenario(custos, receitas, 500, 'orcado')

    expect(cenario.receitaBruta).toBe(1_000_000)
    expect(cenario.imposto).toBe(50_000)
    expect(cenario.receitaLiquida).toBe(950_000)
    expect(cenario.custoFixo).toBe(400_000)
    expect(cenario.custoPercentual).toBe(100_000)
    expect(cenario.custoTotal).toBe(500_000)
    expect(cenario.resultado).toBe(450_000)
    // 450.000 / 950.000 = 47,37%
    expect(cenario.margemBps).toBe(4737)
  })

  it('mostra resultado negativo quando o custo estoura a receita', () => {
    const cenario = calcularCenario([fixo(200_000)], [receita(100_000)], 0, 'orcado')
    expect(cenario.resultado).toBe(-100_000)
    expect(cenario.margemBps).toBe(-10_000) // -100%
  })

  it('não divide por zero quando não há receita', () => {
    const cenario = calcularCenario([fixo(50_000)], [], 1000, 'orcado')
    expect(cenario.receitaLiquida).toBe(0)
    expect(cenario.resultado).toBe(-50_000)
    expect(cenario.margemBps).toBe(0)
  })

  it('imposto zerado não muda a receita líquida', () => {
    const cenario = calcularCenario([], [receita(123_457)], 0, 'orcado')
    expect(cenario.receitaLiquida).toBe(123_457)
  })
})

describe('margem, ticket médio e público', () => {
  it('calcula margem sobre a receita líquida', () => {
    expect(margem(25_000, 100_000)).toBe(2500)
    expect(margem(1, 0)).toBe(0)
  })

  it('ticket médio usa só a receita de bilheteria', () => {
    const receitas = [receita(0, 500_000, true), receita(0, 300_000, false)]
    expect(receitaDeBilheteria(receitas, 'realizado')).toBe(500_000)
    // R$ 5.000 de bilheteria para 200 pagantes = R$ 25,00
    expect(ticketMedio(500_000, 200)).toBe(2500)
  })

  it('ticket médio é zero sem pagante, não infinito', () => {
    expect(ticketMedio(500_000, 0)).toBe(0)
    expect(ticketMedio(500_000, null)).toBe(0)
  })

  it('público total soma pagante e cortesia', () => {
    const resultado = calcularResultadoDoEvento({
      custos: [],
      receitas: [],
      impostoBps: 0,
      publicoPagante: 320,
      publicoCortesia: 45,
    })
    expect(resultado.publicoTotal).toBe(365)
  })
})

describe('distinção entre não preenchido e zero', () => {
  it('marca temRealizado como falso quando ninguém apurou nada', () => {
    const resultado = calcularResultadoDoEvento({
      custos: [fixo(100_000)],
      receitas: [receita(200_000)],
      impostoBps: 0,
      publicoPagante: null,
      publicoCortesia: null,
    })
    expect(resultado.temRealizado).toBe(false)
    // O total realizado é zero, mas a tela precisa saber que é "vazio".
    expect(resultado.realizado.receitaBruta).toBe(0)
  })

  it('marca temRealizado quando alguém preencheu zero de propósito', () => {
    const resultado = calcularResultadoDoEvento({
      custos: [fixo(100_000, 0)],
      receitas: [receita(200_000)],
      impostoBps: 0,
      publicoPagante: null,
      publicoCortesia: null,
    })
    expect(resultado.temRealizado).toBe(true)
  })

  it('custo percentual sozinho não conta como realizado: ele é calculado', () => {
    const resultado = calcularResultadoDoEvento({
      custos: [percentual(1000)],
      receitas: [receita(200_000)],
      impostoBps: 0,
      publicoPagante: null,
      publicoCortesia: null,
    })
    expect(resultado.temRealizado).toBe(false)
  })
})

describe('ponto de equilíbrio', () => {
  const base = {
    ticketMedioCentavos: 5000, // R$ 50
    outrasReceitasCentavos: 0,
    custoFixoCentavos: 1_000_000, // R$ 10.000
    impostoBps: 0,
    percentuaisVariaveisBps: 0,
  }

  it('divide o custo fixo pela contribuição por pagante', () => {
    const ponto = calcularPontoDeEquilibrio(base)
    expect(ponto.viavel).toBe(true)
    if (!ponto.viavel) return
    expect(ponto.contribuicaoPorPaganteCentavos).toBe(5000)
    expect(ponto.pagantesNecessarios).toBe(200)
  })

  it('desconta imposto e custo percentual da contribuição', () => {
    // 50 x (1 - 0,10 - 0,20) = 35
    const ponto = calcularPontoDeEquilibrio({
      ...base,
      impostoBps: 1000,
      percentuaisVariaveisBps: 2000,
    })
    expect(ponto.viavel).toBe(true)
    if (!ponto.viavel) return
    expect(ponto.contribuicaoPorPaganteCentavos).toBe(3500)
    // 1.000.000 / 3.500 = 285,7 -> teto = 286
    expect(ponto.pagantesNecessarios).toBe(286)
  })

  it('arredonda para cima: 200,1 pagantes são 201 pessoas', () => {
    const ponto = calcularPontoDeEquilibrio({ ...base, custoFixoCentavos: 1_000_500 })
    expect(ponto.viavel).toBe(true)
    if (!ponto.viavel) return
    expect(ponto.pagantesNecessarios).toBe(201)
  })

  it('abate as outras receitas antes de exigir bilheteria', () => {
    const ponto = calcularPontoDeEquilibrio({ ...base, outrasReceitasCentavos: 500_000 })
    expect(ponto.viavel).toBe(true)
    if (!ponto.viavel) return
    expect(ponto.faltaCobrirCentavos).toBe(500_000)
    expect(ponto.pagantesNecessarios).toBe(100)
  })

  it('devolve zero pagante quando as outras receitas já cobrem tudo', () => {
    const ponto = calcularPontoDeEquilibrio({ ...base, outrasReceitasCentavos: 1_500_000 })
    expect(ponto.viavel).toBe(true)
    if (!ponto.viavel) return
    expect(ponto.pagantesNecessarios).toBe(0)
  })

  it('declara inviável quando imposto e percentuais somam 100%', () => {
    const ponto = calcularPontoDeEquilibrio({
      ...base,
      impostoBps: 2000,
      percentuaisVariaveisBps: 8000,
    })
    expect(ponto.viavel).toBe(false)
    if (ponto.viavel) return
    expect(ponto.motivo).toMatch(/nenhum volume de público/)
  })

  it('declara inviável quando os percentuais passam de 100%', () => {
    const ponto = calcularPontoDeEquilibrio({ ...base, percentuaisVariaveisBps: 12_000 })
    expect(ponto.viavel).toBe(false)
  })

  it('pede um ticket médio antes de simular', () => {
    const ponto = calcularPontoDeEquilibrio({ ...base, ticketMedioCentavos: 0 })
    expect(ponto.viavel).toBe(false)
    if (ponto.viavel) return
    expect(ponto.motivo).toMatch(/ticket médio/)
  })
})

describe('apuração mensal', () => {
  it('subtrai os custos recorrentes do resultado dos eventos', () => {
    const apuracao = apurarMes([500_000, 300_000, -100_000], [200_000, 50_000])
    expect(apuracao.resultadoDosEventos).toBe(700_000)
    expect(apuracao.custosRecorrentes).toBe(250_000)
    expect(apuracao.resultadoMensal).toBe(450_000)
    expect(apuracao.quantidadeDeEventos).toBe(3)
  })

  it('mês sem evento fica com o prejuízo dos fixos', () => {
    const apuracao = apurarMes([], [200_000])
    expect(apuracao.resultadoMensal).toBe(-200_000)
    expect(apuracao.quantidadeDeEventos).toBe(0)
  })
})
