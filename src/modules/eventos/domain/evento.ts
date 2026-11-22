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

/**
 * O nome digitado para excluir de vez é o do evento? Sem diferenciar maiúscula
 * nem espaço nas pontas: a confirmação existe para fazer a pessoa ler o nome, e
 * não para reprovar quem digitou "sexta baile" em vez de "Sexta Baile".
 */
export function nomeConfere(digitado: string, nome: string): boolean {
  const normalizar = (texto: string) => texto.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')
  return normalizar(digitado) !== '' && normalizar(digitado) === normalizar(nome)
}

/** Status em que faz sentido apurar público e valores realizados. */
export function aceitaApuracao(status: StatusEvento): boolean {
  return status === 'realizado' || status === 'confirmado'
}

/**
 * Cor de cada status — o ciclo de vida do design system, do rascunho ao caixa
 * fechado:
 *
 *   rascunho    criado, sem data firmada            -> apagado (cinza)
 *   planejado   data e local definidos, orçado       -> âmbar (pede atenção)
 *   confirmado  fechado com a casa e o line-up       -> violeta (vai acontecer)
 *   realizado   aconteceu, valores apurados          -> lima (passou pelo caixa)
 *   cancelado   não rolou, contas revisadas          -> rosa
 *
 * É a regra 2 do design aplicada ao status: violeta é o que ainda vai
 * acontecer, lima é o que já passou pelo caixa.
 */
export const TOM_STATUS: Record<
  StatusEvento,
  'apagado' | 'atencao' | 'violeta' | 'acento' | 'negativo'
> = {
  rascunho: 'apagado',
  planejado: 'atencao',
  confirmado: 'violeta',
  realizado: 'acento',
  cancelado: 'negativo',
}

/** Uma frase por status, do design ("Status do evento"). */
export const DESCRICAO_STATUS: Record<StatusEvento, string> = {
  rascunho: 'Criado, sem data firmada',
  planejado: 'Data e local definidos, orçado',
  confirmado: 'Fechado com a casa e o line-up',
  realizado: 'Aconteceu, valores apurados',
  cancelado: 'Não rolou, contas revisadas',
}

/**
 * Ocupação em relação à capacidade. Devolve null quando não há capacidade
 * cadastrada — melhor não mostrar nada do que mostrar 0%.
 */
export function ocupacaoEmBps(publicoTotal: number, capacidade: number | null): number | null {
  if (!capacidade || capacidade <= 0) return null
  return Math.round((publicoTotal / capacidade) * 10_000)
}
