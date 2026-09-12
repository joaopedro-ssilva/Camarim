/**
 * Aritmética monetária. Toda conta com dinheiro no sistema passa por aqui.
 *
 * Invariantes:
 *  - Dinheiro é SEMPRE inteiro em centavos. Nunca float, nem temporariamente.
 *  - Percentual é SEMPRE inteiro em pontos-base (bps): 1% = 100 bps.
 *    A coluna numeric(5,2) do banco chega como string ('10.00') e é convertida
 *    aqui por parsing de texto, nunca por parseFloat.
 *  - Multiplicação usa BigInt: centavos x bps estoura Number.MAX_SAFE_INTEGER
 *    a partir de ~R$ 9 bilhões, e um produto financeiro não pode ter esse teto.
 *  - Arredondamento é meio-para-cima em valor absoluto (half away from zero),
 *    a regra que o usuário brasileiro espera de uma calculadora.
 */

/** Valor monetário inteiro, em centavos. */
export type Centavos = number

/** Percentual inteiro em pontos-base. 10% = 1000 bps. */
export type Bps = number

export const ZERO: Centavos = 0

const TETO_CENTAVOS = Number.MAX_SAFE_INTEGER

function garantirInteiro(valor: number, origem: string): number {
  if (!Number.isFinite(valor) || !Number.isInteger(valor)) {
    throw new Error(`${origem}: esperado inteiro em centavos, recebido ${valor}`)
  }
  if (Math.abs(valor) > TETO_CENTAVOS) {
    throw new Error(`${origem}: valor fora da faixa representável (${valor})`)
  }
  return valor
}

/**
 * Divisão de bigint com arredondamento meio-para-cima em valor absoluto.
 * É o único ponto do sistema onde um centavo pode aparecer ou sumir.
 */
function dividirArredondando(numerador: bigint, denominador: bigint): number {
  if (denominador === 0n) throw new Error('divisão por zero em money.ts')
  const negativo = numerador < 0n !== denominador < 0n
  const n = numerador < 0n ? -numerador : numerador
  const d = denominador < 0n ? -denominador : denominador
  // floor((n / d) + 1/2) sem sair dos inteiros.
  const q = (n * 2n + d) / (d * 2n)
  const resultado = negativo ? -q : q
  const comoNumero = Number(resultado)
  if (!Number.isSafeInteger(comoNumero)) {
    throw new Error(`resultado fora da faixa segura: ${resultado.toString()}`)
  }
  return comoNumero
}

export function somar(...valores: Array<Centavos | null | undefined>): Centavos {
  let total = 0
  for (const valor of valores) {
    if (valor == null) continue
    total += garantirInteiro(valor, 'somar')
  }
  return garantirInteiro(total, 'somar')
}

export function somarLista(valores: Iterable<Centavos | null | undefined>): Centavos {
  let total = 0
  for (const valor of valores) {
    if (valor == null) continue
    total += garantirInteiro(valor, 'somarLista')
  }
  return garantirInteiro(total, 'somarLista')
}

export function subtrair(a: Centavos, b: Centavos): Centavos {
  return garantirInteiro(
    garantirInteiro(a, 'subtrair') - garantirInteiro(b, 'subtrair'),
    'subtrair',
  )
}

/** valor x (bps / 10000), arredondado. Base de todo custo percentual e imposto. */
export function aplicarBps(valor: Centavos, bps: Bps): Centavos {
  garantirInteiro(valor, 'aplicarBps')
  garantirInteiro(bps, 'aplicarBps')
  if (bps === 0) return 0
  return dividirArredondando(BigInt(valor) * BigInt(bps), 10_000n)
}

/** Multiplica um valor por uma quantidade inteira (ex.: ticket x pagantes). */
export function multiplicarPor(valor: Centavos, quantidade: number): Centavos {
  garantirInteiro(valor, 'multiplicarPor')
  if (!Number.isInteger(quantidade)) {
    throw new Error('multiplicarPor exige quantidade inteira; use aplicarBps para percentual')
  }
  return dividirArredondando(BigInt(valor) * BigInt(quantidade), 1n)
}

/** Divide um valor por um inteiro (ex.: ticket médio). Devolve 0 se divisor <= 0. */
export function dividirPor(valor: Centavos, divisor: number): Centavos {
  garantirInteiro(valor, 'dividirPor')
  if (!Number.isInteger(divisor)) throw new Error('dividirPor exige divisor inteiro')
  if (divisor <= 0) return 0
  return dividirArredondando(BigInt(valor), BigInt(divisor))
}

/**
 * Razão entre dois valores, em bps. Usada por margem.
 * Devolve 0 quando a base é zero — a especificação define margem 0 nesse caso.
 */
export function razaoEmBps(parte: Centavos, base: Centavos): Bps {
  garantirInteiro(parte, 'razaoEmBps')
  garantirInteiro(base, 'razaoEmBps')
  if (base === 0) return 0
  return dividirArredondando(BigInt(parte) * 10_000n, BigInt(base))
}

// --------------------------------------------------------------------------
// Percentual: banco (numeric(5,2), string) <-> bps (inteiro)
// --------------------------------------------------------------------------

const PADRAO_PERCENTUAL = /^(-)?(\d{1,3})(?:[.,](\d{1,2}))?$/

/**
 * Converte o percentual como vem do banco ou do formulário para bps.
 * Aceita '10', '10.5', '10,50', 10 e 10.5. Rejeita o resto.
 */
export function bpsDePercentual(percentual: string | number | null | undefined): Bps {
  if (percentual === null || percentual === undefined || percentual === '') return 0
  const texto =
    typeof percentual === 'number'
      ? Number.isFinite(percentual)
        ? percentual.toFixed(2)
        : ''
      : percentual.trim()
  const partes = PADRAO_PERCENTUAL.exec(texto)
  if (!partes) throw new Error(`percentual inválido: ${String(percentual)}`)
  const sinal = partes[1]
  const inteiro = partes[2] ?? '0'
  const decimais = partes[3] ?? ''
  const casas = decimais.padEnd(2, '0')
  const bps = Number(inteiro) * 100 + Number(casas)
  return sinal === '-' ? -bps : bps
}

/** Volta para o formato da coluna numeric(5,2): '10.00'. */
export function percentualDeBps(bps: Bps): string {
  garantirInteiro(bps, 'percentualDeBps')
  const negativo = bps < 0
  const absoluto = Math.abs(bps)
  const inteiro = Math.trunc(absoluto / 100)
  const casas = String(absoluto % 100).padStart(2, '0')
  return `${negativo ? '-' : ''}${inteiro}.${casas}`
}

// --------------------------------------------------------------------------
// Entrada e saída de texto
// --------------------------------------------------------------------------

/**
 * Lê o que o usuário digitou num campo de dinheiro e devolve centavos.
 * Aceita '1.234,56', '1234,56', '1234.56', 'R$ 1.234,56', '1234'.
 * '1234' significa mil duzentos e trinta e quatro reais, não doze reais.
 * Devolve null para entrada vazia — que é diferente de zero.
 */
export function centavosDeTexto(entrada: string | null | undefined): Centavos | null {
  if (entrada === null || entrada === undefined) return null
  const limpo = entrada.replace(/[^\d,.-]/g, '').trim()
  if (limpo === '' || limpo === '-') return null

  const negativo = limpo.startsWith('-')
  let corpo = negativo ? limpo.slice(1) : limpo

  const ultimaVirgula = corpo.lastIndexOf(',')
  const ultimoPonto = corpo.lastIndexOf('.')
  const separador = Math.max(ultimaVirgula, ultimoPonto)

  let reais: string
  let centavos: string

  // Só é separador decimal se tiver 1 ou 2 dígitos depois. '1.234' é milhar.
  const digitosDepois = separador === -1 ? 0 : corpo.length - separador - 1
  if (separador !== -1 && digitosDepois >= 1 && digitosDepois <= 2) {
    reais = corpo.slice(0, separador).replace(/[.,]/g, '')
    centavos = corpo.slice(separador + 1).padEnd(2, '0')
  } else {
    corpo = corpo.replace(/[.,]/g, '')
    reais = corpo
    centavos = '00'
  }

  if (reais === '') reais = '0'
  if (!/^\d+$/.test(reais) || !/^\d{2}$/.test(centavos)) return null

  const total = Number(reais) * 100 + Number(centavos)
  if (!Number.isSafeInteger(total)) return null
  return negativo ? -total : total
}

const FORMATO_BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const FORMATO_NUMERO = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const FORMATO_COMPACTO = new Intl.NumberFormat('pt-BR', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

/** 'R$ 1.234,56'. Só para exibição — nunca reentre este texto num cálculo. */
export function formatarBRL(centavos: Centavos | null | undefined): string {
  if (centavos == null) return '—'
  return FORMATO_BRL.format(centavos / 100)
}

/** '1.234,56' — para grade, onde o R$ repetido só polui a coluna. */
export function formatarValor(centavos: Centavos | null | undefined): string {
  if (centavos == null) return '—'
  return FORMATO_NUMERO.format(centavos / 100)
}

/** 'R$ 12,3 mil' — para eixo de gráfico, onde não cabe o valor inteiro. */
export function formatarValorCompacto(centavos: Centavos | null | undefined): string {
  if (centavos == null) return '—'
  return `R$ ${FORMATO_COMPACTO.format(centavos / 100)}`
}

/** Texto editável de um campo de dinheiro: '1234,56' (sem separador de milhar). */
export function textoDeCentavos(centavos: Centavos | null | undefined): string {
  if (centavos == null) return ''
  const negativo = centavos < 0
  const absoluto = Math.abs(centavos)
  const reais = Math.trunc(absoluto / 100)
  const resto = String(absoluto % 100).padStart(2, '0')
  return `${negativo ? '-' : ''}${reais},${resto}`
}

/** '12,50%' a partir de bps. */
export function formatarPercentual(bps: Bps | null | undefined, casas = 2): string {
  if (bps == null) return '—'
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(bps / 100)}%`
}
