/**
 * Regras puras do pagamento de uma conta. Sem I/O: o service decide com elas e a
 * tela mostra com elas, para o otimista nunca discordar do servidor.
 */
import { aplicarBps } from '@/lib/money'

export interface ContaParaPagar {
  tipoValor: 'fixo' | 'percentual'
  valorOrcadoCentavos: number
  valorRealizadoCentavos: number | null
}

/**
 * Quanto a conta vale. null em custo percentual: o devido sai da receita da
 * festa, que o servidor não tem à mão nesta hora e a tela calcula.
 */
export function devidoDaConta(conta: ContaParaPagar): number | null {
  if (conta.tipoValor !== 'fixo') return null
  return conta.valorRealizadoCentavos ?? conta.valorOrcadoCentavos
}

/**
 * Quanto vale um custo percentual: sobre a receita realizada assim que houver
 * apuração, e sobre a prevista antes disso.
 */
export function devidoDoPercentual(
  percentualBps: number,
  receitaRealizada: number,
  receitaPrevista: number,
): number {
  return aplicarBps(receitaRealizada > 0 ? receitaRealizada : receitaPrevista, percentualBps)
}

/** O que falta para quitar, nunca negativo. null quando o devido é desconhecido. */
export function restanteDaConta(conta: ContaParaPagar, pagoCentavos: number): number | null {
  const devido = devidoDaConta(conta)
  return devido === null ? null : Math.max(0, devido - pagoCentavos)
}

/**
 * Este pagamento encerra a conta?
 *
 * A tela pode dizer que sim (é ela que sabe o devido do percentual). Em custo
 * fixo o servidor confere sozinho, para nenhuma tela deixar em aberto uma conta
 * paga por inteiro.
 */
export function pagamentoQuita(
  conta: ContaParaPagar,
  pagoAntes: number,
  valorAgora: number,
  telaDisseQueQuita: boolean,
): boolean {
  if (telaDisseQueQuita) return true
  const devido = devidoDaConta(conta)
  return devido !== null && pagoAntes + valorAgora >= devido
}
