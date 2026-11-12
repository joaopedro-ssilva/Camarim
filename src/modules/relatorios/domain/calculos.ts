/**
 * Os cálculos do produto. Funções puras: entram números, saem números.
 *
 * São o coração do sistema. Erro aqui destrói a confiança do usuário de um
 * jeito que nenhuma outra tela consegue — quem não confia no número volta para
 * a planilha. Por isso cada função tem teste unitário em calculos.test.ts, e
 * por isso nada aqui toca banco, rede ou Date.
 *
 * Rodam nos dois lados: o servidor confirma, mas o cliente recalcula total,
 * margem e ponto de equilíbrio na hora, sem ida ao servidor (seção 9).
 *
 * Convenções, sem exceção:
 *  - dinheiro em centavos inteiros
 *  - percentual em bps (1% = 100 bps)
 *  - `valor_realizado` nulo conta como zero no total, mas quem chama sabe
 *    distinguir "não preenchido" de "zero" pelo campo `temRealizado`
 *
 * SEM IMPOSTO, por decisão do dono do produto (2026-11-12). Um percentual
 * sobre a receita bruta inteira estava errado mais vezes do que certo: o
 * ingresso de plataforma já chega líquido, e o imposto costuma valer só para
 * algumas receitas. Em vez de um número que engana, nenhum. A coluna
 * `evento.percentual_imposto` continua no banco, com o que foi digitado, e
 * nada a lê. Quando o imposto voltar, ele volta por receita, não por evento.
 */
import {
  aplicarBps,
  dividirPor,
  razaoEmBps,
  somarLista,
  subtrair,
  type Bps,
  type Centavos,
} from '@/lib/money'

export type Cenario = 'orcado' | 'realizado'

export interface LinhaDeCusto {
  tipoValor: 'fixo' | 'percentual'
  /** Usado quando tipoValor = 'fixo'. */
  valorOrcadoCentavos: Centavos
  /** Usado quando tipoValor = 'percentual'. */
  percentualBps: Bps
  /** null = ainda não realizado. Só vale para custo fixo. */
  valorRealizadoCentavos: Centavos | null
}

export interface LinhaDeReceita {
  ehBilheteria: boolean
  valorPrevistoCentavos: Centavos
  valorRealizadoCentavos: Centavos | null
}

export interface ResumoDeCenario {
  receitaBruta: Centavos
  custoFixo: Centavos
  custoPercentual: Centavos
  custoTotal: Centavos
  resultado: Centavos
  margemBps: Bps
}

export interface ResultadoDoEvento {
  orcado: ResumoDeCenario
  realizado: ResumoDeCenario
  /** Bilheteria realizada; base do ticket médio. */
  receitaBilheteriaRealizada: Centavos
  ticketMedioCentavos: Centavos
  publicoTotal: number
  /** false = ninguém preencheu realizado ainda. A tela não deve fingir que é zero. */
  temRealizado: boolean
}

// --------------------------------------------------------------------------
// Blocos
// --------------------------------------------------------------------------

/** Σ das receitas do cenário. Realizado nulo entra como zero. */
export function receitaBruta(receitas: readonly LinhaDeReceita[], cenario: Cenario): Centavos {
  return somarLista(
    receitas.map((linha) =>
      cenario === 'orcado' ? linha.valorPrevistoCentavos : (linha.valorRealizadoCentavos ?? 0),
    ),
  )
}

/** Σ dos custos de valor fixo, na coluna do cenário. */
export function custoFixo(custos: readonly LinhaDeCusto[], cenario: Cenario): Centavos {
  return somarLista(
    custos
      .filter((linha) => linha.tipoValor === 'fixo')
      .map((linha) =>
        cenario === 'orcado' ? linha.valorOrcadoCentavos : (linha.valorRealizadoCentavos ?? 0),
      ),
  )
}

/**
 * Σ dos custos percentuais, sempre calculados sobre a receita bruta do cenário
 * — prevista no orçado, realizada no realizado.
 *
 * Consequência prática: a coluna `valor_realizado_centavos` de uma linha
 * percentual NÃO entra na conta. O valor realizado de um custo percentual é o
 * que a receita realizada produziu, não um número digitado. A grade mostra esse
 * valor calculado e não deixa editar. Ver DESAFIOS.md.
 */
export function custoPercentual(
  custos: readonly LinhaDeCusto[],
  receitaBrutaCentavos: Centavos,
): Centavos {
  return somarLista(
    custos
      .filter((linha) => linha.tipoValor === 'percentual')
      .map((linha) => aplicarBps(receitaBrutaCentavos, linha.percentualBps)),
  )
}

/** Soma dos percentuais dos custos variáveis. Base do ponto de equilíbrio. */
export function somaDosPercentuais(custos: readonly LinhaDeCusto[]): Bps {
  let total = 0
  for (const linha of custos) {
    if (linha.tipoValor === 'percentual') total += linha.percentualBps
  }
  return total
}

/** margem = resultado / receita. 0 quando não há receita. */
export function margem(resultadoCentavos: Centavos, receitaCentavos: Centavos): Bps {
  return razaoEmBps(resultadoCentavos, receitaCentavos)
}

export function receitaDeBilheteria(
  receitas: readonly LinhaDeReceita[],
  cenario: Cenario,
): Centavos {
  return somarLista(
    receitas
      .filter((linha) => linha.ehBilheteria)
      .map((linha) =>
        cenario === 'orcado' ? linha.valorPrevistoCentavos : (linha.valorRealizadoCentavos ?? 0),
      ),
  )
}

/** ticket médio = bilheteria / pagantes. 0 se não houve pagante. */
export function ticketMedio(
  receitaBilheteriaCentavos: Centavos,
  publicoPagante: number | null,
): Centavos {
  if (!publicoPagante || publicoPagante <= 0) return 0
  return dividirPor(receitaBilheteriaCentavos, publicoPagante)
}

// --------------------------------------------------------------------------
// Cenário completo
// --------------------------------------------------------------------------

export function calcularCenario(
  custos: readonly LinhaDeCusto[],
  receitas: readonly LinhaDeReceita[],
  cenario: Cenario,
): ResumoDeCenario {
  const bruta = receitaBruta(receitas, cenario)
  const fixo = custoFixo(custos, cenario)
  const percentual = custoPercentual(custos, bruta)
  const total = fixo + percentual
  const resultado = subtrair(bruta, total)

  return {
    receitaBruta: bruta,
    custoFixo: fixo,
    custoPercentual: percentual,
    custoTotal: total,
    resultado,
    margemBps: margem(resultado, bruta),
  }
}

export function calcularResultadoDoEvento(entrada: {
  custos: readonly LinhaDeCusto[]
  receitas: readonly LinhaDeReceita[]
  publicoPagante: number | null
  publicoCortesia: number | null
}): ResultadoDoEvento {
  const { custos, receitas, publicoPagante, publicoCortesia } = entrada

  const bilheteriaRealizada = receitaDeBilheteria(receitas, 'realizado')

  const temRealizado =
    receitas.some((linha) => linha.valorRealizadoCentavos !== null) ||
    custos.some((linha) => linha.tipoValor === 'fixo' && linha.valorRealizadoCentavos !== null)

  return {
    orcado: calcularCenario(custos, receitas, 'orcado'),
    realizado: calcularCenario(custos, receitas, 'realizado'),
    receitaBilheteriaRealizada: bilheteriaRealizada,
    ticketMedioCentavos: ticketMedio(bilheteriaRealizada, publicoPagante),
    publicoTotal: (publicoPagante ?? 0) + (publicoCortesia ?? 0),
    temRealizado,
  }
}

// --------------------------------------------------------------------------
// Ponto de equilíbrio
// --------------------------------------------------------------------------

export interface EntradaPontoDeEquilibrio {
  /** Ticket médio hipotético que o usuário ajusta no simulador. */
  ticketMedioCentavos: Centavos
  /** Receitas previstas que NÃO são bilheteria (bar, camarote, patrocínio). */
  outrasReceitasCentavos: Centavos
  custoFixoCentavos: Centavos
  /** Σ dos percentuais dos custos variáveis. */
  percentuaisVariaveisBps: Bps
}

export type PontoDeEquilibrio =
  | {
      viavel: true
      pagantesNecessarios: number
      contribuicaoPorPaganteCentavos: Centavos
      /** Quanto falta cobrir depois das outras receitas. */
      faltaCobrirCentavos: Centavos
    }
  | { viavel: false; motivo: string; contribuicaoPorPaganteCentavos: Centavos }

/**
 * Quantos pagantes zeram o evento, dado um ticket médio hipotético.
 *
 *   contribuição por pagante = ticket × (1 − percentuais)
 *   pagantes = teto((custo_fixo − outras_receitas) / contribuição)
 *
 * Quando a contribuição é zero ou negativa, não existe número de pagante que
 * feche a conta: cada ingresso vendido custa dinheiro. A tela precisa dizer
 * isso com todas as letras em vez de mostrar um número absurdo.
 */
export function calcularPontoDeEquilibrio(
  entrada: EntradaPontoDeEquilibrio,
): PontoDeEquilibrio {
  const {
    ticketMedioCentavos,
    outrasReceitasCentavos,
    custoFixoCentavos,
    percentuaisVariaveisBps,
  } = entrada

  const fatorBps = 10_000 - percentuaisVariaveisBps
  const contribuicao = aplicarBps(ticketMedioCentavos, fatorBps)

  if (ticketMedioCentavos <= 0) {
    return {
      viavel: false,
      motivo: 'informe um ticket médio maior que zero para simular',
      contribuicaoPorPaganteCentavos: 0,
    }
  }

  if (fatorBps <= 0) {
    return {
      viavel: false,
      motivo:
        'os custos percentuais somam 100% ou mais da receita: nenhum volume de público fecha a conta',
      contribuicaoPorPaganteCentavos: contribuicao,
    }
  }

  if (contribuicao <= 0) {
    return {
      viavel: false,
      motivo: 'cada pagante entra sem sobrar nada para cobrir os custos fixos',
      contribuicaoPorPaganteCentavos: contribuicao,
    }
  }

  const faltaCobrir = subtrair(custoFixoCentavos, outrasReceitasCentavos)

  if (faltaCobrir <= 0) {
    // As outras receitas já cobrem o custo fixo: o evento fecha sem bilheteria.
    return {
      viavel: true,
      pagantesNecessarios: 0,
      contribuicaoPorPaganteCentavos: contribuicao,
      faltaCobrirCentavos: 0,
    }
  }

  return {
    viavel: true,
    pagantesNecessarios: Math.ceil(faltaCobrir / contribuicao),
    contribuicaoPorPaganteCentavos: contribuicao,
    faltaCobrirCentavos: faltaCobrir,
  }
}

// --------------------------------------------------------------------------
// Apuração mensal
// --------------------------------------------------------------------------

export interface ApuracaoMensal {
  resultadoDosEventos: Centavos
  custosRecorrentes: Centavos
  resultadoMensal: Centavos
  quantidadeDeEventos: number
}

/**
 * resultado_mensal = Σ resultado dos eventos do mês − Σ custos recorrentes
 * vigentes no mês. Quem chama já filtrou fora evento cancelado e arquivado —
 * eles ficam de fora de qualquer agregação (seção 7).
 */
export function apurarMes(
  resultadosDeEventos: readonly Centavos[],
  custosRecorrentes: readonly Centavos[],
): ApuracaoMensal {
  const eventos = somarLista(resultadosDeEventos)
  const recorrentes = somarLista(custosRecorrentes)
  return {
    resultadoDosEventos: eventos,
    custosRecorrentes: recorrentes,
    resultadoMensal: subtrair(eventos, recorrentes),
    quantidadeDeEventos: resultadosDeEventos.length,
  }
}

/**
 * Como a tela CHAMA os dois cenarios de resultado e de margem.
 *
 * Aqui nao cabe "pago" nem "recebido", porque resultado e a diferenca entre os
 * dois lados. O par e previsto/real: "resultado previsto" contra "resultado
 * real" se le sem glossario.
 *
 * Duas formas porque margem e feminina em portugues e "Margem previsto" nao e
 * portugues.
 */
export const ROTULO_CENARIO_RESULTADO = {
  orcado: "Previsto",
  realizado: "Real",
} as const

export const ROTULO_CENARIO_MARGEM = {
  orcado: "Prevista",
  realizado: "Real",
} as const
