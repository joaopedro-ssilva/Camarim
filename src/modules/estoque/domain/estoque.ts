/**
 * As regras do estoque, em funções puras: sinal do movimento, contagem, saldo
 * depois da folha, consumo da festa e valor parado. Servidor e tela usam as mesmas.
 */
import { multiplicarPor } from '@/lib/money'
import { ROTULO_UNIDADE, type TipoDeMovimento, type Unidade } from '../schema'

/** A quantidade como vai para o livro: entrada soma, saída subtrai. */
export function quantidadeComSinal(tipo: Exclude<TipoDeMovimento, 'ajuste'>, quantidade: number): number {
  return tipo === 'compra' || tipo === 'sobra' ? quantidade : -quantidade
}

/**
 * Contagem física: o que se contou menos o que o livro diz. Zero quer dizer que
 * bateu, e nenhum movimento é gravado.
 */
export function diferencaDaContagem(saldo: number, contado: number): number {
  return contado - saldo
}

/** O saldo depois de trocar o que a folha da festa dizia pelo que diz agora. */
export function saldoDepoisDaFolha(
  saldo: number,
  antes: { levado: number; sobrou: number },
  agora: { levado: number; sobrou: number },
): number {
  return saldo + antes.levado - antes.sobrou - agora.levado + agora.sobrou
}

/**
 * O que a festa consumiu: o que foi levado menos o que voltou.
 *
 * null quando a conta não fecha: sobrou MAIS do que foi levado do estoque, o que
 * só acontece se parte veio de compra feita direto para a festa, fora do livro.
 * Mostrar um consumo negativo seria inventar um número.
 */
export function consumoDaFesta(levado: number, sobrou: number): number | null {
  if (levado === 0 || sobrou > levado) return null
  return levado - sobrou
}

export type SituacaoDoItem = 'sem_estoque' | 'abaixo' | 'ok'

export function situacaoDoItem(saldo: number, minimo: number | null): SituacaoDoItem {
  if (saldo <= 0) return 'sem_estoque'
  if (minimo !== null && saldo < minimo) return 'abaixo'
  return 'ok'
}

/** Precisa de atenção: tem mínimo definido e o saldo está abaixo dele. */
export function estaAbaixoDoMinimo(saldo: number, minimo: number | null): boolean {
  return minimo !== null && minimo > 0 && saldo < minimo
}

/**
 * Quantidade × preço de referência. INFORMATIVO: mora na tela do estoque e nunca
 * entra em `relatorios/domain/calculos.ts` (docs/ESTOQUE.md, seção 2).
 */
export function valorParado(itens: ReadonlyArray<{ saldo: number; custoReferenciaCentavos: number | null }>): number {
  return itens.reduce(
    (total, item) =>
      item.saldo > 0 && item.custoReferenciaCentavos !== null
        ? total + multiplicarPor(item.custoReferenciaCentavos, item.saldo)
        : total,
    0,
  )
}

/** "14 garrafas", "1 fardo". */
export function comUnidade(quantidade: number, unidade: Unidade): string {
  const rotulo = ROTULO_UNIDADE[unidade]
  const absoluto = Math.abs(quantidade)
  return `${quantidade.toLocaleString('pt-BR')} ${absoluto === 1 ? rotulo.um : rotulo.varios}`
}
