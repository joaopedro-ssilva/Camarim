/**
 * Regras puras do custo recorrente. Sem I/O.
 *
 * Custo recorrente é o que a produtora paga TODO mês independentemente de haver
 * festa: aluguel da sala, contador, assinatura de software, salário fixo. Ele
 * não pertence a evento nenhum — e é exatamente por isso que existe. Sem ele, a
 * soma dos resultados dos eventos parece o lucro da produtora, e não é.
 */
import { primeiroDiaDoMes, ultimoDiaDoMes, type DataISO } from '@/lib/dates'

export interface VigenciaDeCusto {
  vigenciaInicio: DataISO
  /** null = ainda vigente, sem data de término. */
  vigenciaFim: DataISO | null
  ativo: boolean
}

/**
 * O custo entra na apuração deste mês?
 *
 * **Regra: entra se a vigência encostar no mês, e entra pelo valor cheio.**
 *
 * O rateio por dia foi considerado e descartado. Um aluguel contratado no dia
 * 20 de março é cobrado inteiro em março — o boleto não vem proporcional, e um
 * relatório que mostrasse 11/31 do aluguel discordaria do extrato bancário. O
 * produto existe para bater com o extrato.
 *
 * A comparação é entre strings 'AAAA-MM-DD', que em ISO ordenam igual a data.
 * Nenhum `Date` é construído aqui, então não há fuso para errar.
 */
export function vigenteNoMes(custo: VigenciaDeCusto, ano: number, mes: number): boolean {
  if (!custo.ativo) return false

  const primeiroDia = primeiroDiaDoMes(ano, mes)
  const ultimoDia = ultimoDiaDoMes(ano, mes)

  // Começou depois do fim do mês: ainda não vale.
  if (custo.vigenciaInicio > ultimoDia) return false
  // Terminou antes do início do mês: já não vale.
  if (custo.vigenciaFim !== null && custo.vigenciaFim < primeiroDia) return false

  return true
}

/**
 * O dia do vencimento no mês pedido, como data civil.
 *
 * Dia 31 num mês de 30 cai no último dia, não vaza para o mês seguinte: quem
 * cadastrou "vence dia 31" quis dizer "no fim do mês". Devolve null quando o
 * custo não tem dia de vencimento — é despesa do mês sem data marcada.
 */
export function vencimentoNoMes(
  diaVencimento: number | null,
  ano: number,
  mes: number,
): DataISO | null {
  if (diaVencimento === null) return null

  const ultimoDia = ultimoDiaDoMes(ano, mes)
  const ultimoDiaDoNumero = Number(ultimoDia.slice(8, 10))
  const dia = Math.min(Math.max(diaVencimento, 1), ultimoDiaDoNumero)

  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}` as DataISO
}

/**
 * Texto curto da vigência, para a lista.
 *
 * "Desde 03/2026" quando não tem fim, "03/2026 a 08/2026" quando tem. Mês e ano
 * bastam: vigência de custo recorrente é decisão mensal, e mostrar o dia sugere
 * uma precisão que a regra de apuração não usa.
 */
export function descreverVigencia(inicio: DataISO, fim: DataISO | null): string {
  const curto = (data: DataISO) => `${data.slice(5, 7)}/${data.slice(0, 4)}`
  return fim === null ? `Desde ${curto(inicio)}` : `${curto(inicio)} a ${curto(fim)}`
}
