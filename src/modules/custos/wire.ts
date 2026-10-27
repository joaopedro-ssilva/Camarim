import { paraData, type Serializado } from '@/lib/wire'
import type { PendenciaVisivel } from './types'

/**
 * A pendência como ela atravessa a rede.
 *
 * `CustoVisivel` não precisa disto: nele toda data é dia civil, string
 * `'AAAA-MM-DD'`, e string não muda de forma no JSON. `PendenciaVisivel` tem
 * uma só: `eventoDataInicio`, que é `timestamptz`. É ela que exige o módulo
 * ter wire. Ver lib/wire.ts e DESAFIOS.md 1.5.
 */
export type PendenciaSerializada = Serializado<PendenciaVisivel>

export function reidratarPendencia(bruta: PendenciaSerializada): PendenciaVisivel {
  return { ...bruta, eventoDataInicio: paraData(bruta.eventoDataInicio) }
}
