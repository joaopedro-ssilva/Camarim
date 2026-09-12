/**
 * Regras puras do evento. Sem I/O.
 */
import { somarDias, type DataISO } from '@/lib/dates'
import type { StatusEvento } from '../schema'

/**
 * A data sugerida ao duplicar: a semana seguinte, mantendo dia da semana e
 * hora. Casa noturna faz a mesma festa toda semana — sugerir "daqui a 7 dias"
 * acerta na primeira tentativa na esmagadora maioria dos casos, e é o que faz
 * a duplicação levar menos de um minuto.
 *
 * A duração é preservada, inclusive quando o evento atravessa a meia-noite.
 */
export function sugerirProximaOcorrencia(
  inicioLocal: string,
  fimLocal: string,
  semanas = 1,
): { dataInicioLocal: string; dataFimLocal: string } {
  const dias = 7 * semanas
  return {
    dataInicioLocal: deslocarDataHoraLocal(inicioLocal, dias),
    dataFimLocal: deslocarDataHoraLocal(fimLocal, dias),
  }
}

/** Desloca 'AAAA-MM-DDTHH:mm' em N dias, sem tocar na hora. */
export function deslocarDataHoraLocal(dataHoraLocal: string, dias: number): string {
  const [dia, hora] = dataHoraLocal.split('T')
  if (!dia || !hora) throw new Error(`data e hora local inválidas: ${dataHoraLocal}`)
  return `${somarDias(dia as DataISO, dias)}T${hora}`
}

/**
 * Evento cancelado e evento arquivado ficam FORA de qualquer agregação
 * (seção 7). Esta função é a única definição disso no sistema.
 */
export function entraNasAgregacoes(evento: {
  status: StatusEvento
  arquivado: boolean
}): boolean {
  return !evento.arquivado && evento.status !== 'cancelado'
}

/** Status em que faz sentido apurar público e valores realizados. */
export function aceitaApuracao(status: StatusEvento): boolean {
  return status === 'realizado' || status === 'confirmado'
}

/**
 * Cor de cada status, no vocabulario de uma mesa de producao.
 *
 * O acento (azul) NAO aparece aqui de proposito: ele significa interacao —
 * selecao, foco, acao. Gastar azul num estado passivo dilui o unico sinal que
 * o usuario aprende a associar a "eu posso clicar nisso".
 *
 *   planejado  rascunho, ainda nao vale nada    -> apagado
 *   confirmado combinado, e o que esta VIVO      -> acento
 *   realizado  ja aconteceu, esta encerrado      -> neutro
 *   cancelado  saiu de todas as agregacoes       -> negativo
 *
 * O acento marca o confirmado porque e o unico estado que ainda pede acao do
 * usuario. Evento realizado e passado: informa, mas nao chama.
 */
export const TOM_STATUS: Record<
  StatusEvento,
  'neutro' | 'acento' | 'apagado' | 'negativo'
> = {
  planejado: 'apagado',
  confirmado: 'acento',
  realizado: 'neutro',
  cancelado: 'negativo',
}

/**
 * Ocupação em relação à capacidade. Devolve null quando não há capacidade
 * cadastrada — melhor não mostrar nada do que mostrar 0%.
 */
export function ocupacaoEmBps(publicoTotal: number, capacidade: number | null): number | null {
  if (!capacidade || capacidade <= 0) return null
  return Math.round((publicoTotal / capacidade) * 10_000)
}
