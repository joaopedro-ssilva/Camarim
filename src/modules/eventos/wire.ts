import { paraData, type Serializado } from '@/lib/wire'
import type { EventoDetalhado, EventoNaLista } from './types'

/**
 * O evento como ele atravessa a rede, e como voltar dele.
 * Ver o comentário de lib/wire.ts para o porquê.
 */
export type EventoNaListaSerializado = Serializado<EventoNaLista>
export type EventoDetalhadoSerializado = Serializado<EventoDetalhado>

export function reidratarEvento(bruto: EventoNaListaSerializado): EventoNaLista {
  return {
    ...bruto,
    dataInicio: paraData(bruto.dataInicio),
    dataFim: paraData(bruto.dataFim),
  }
}

export function reidratarEventoDetalhado(
  bruto: EventoDetalhadoSerializado,
): EventoDetalhado {
  return {
    ...bruto,
    dataInicio: paraData(bruto.dataInicio),
    dataFim: paraData(bruto.dataFim),
  }
}
