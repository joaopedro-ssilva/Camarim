import { paraData, type Serializado } from '@/lib/wire'
import type { CronogramaDoEvento, PostVisivel } from './types'

/**
 * O cronograma como ele atravessa a rede, e como voltar dele.
 * `dataHora` do post é `Date` e vira string no JSON. Ver lib/wire.ts.
 */
export type PostSerializado = Serializado<PostVisivel>
export type CronogramaSerializado = Serializado<CronogramaDoEvento>

export function reidratarPost(bruto: PostSerializado): PostVisivel {
  return { ...bruto, dataHora: paraData(bruto.dataHora) }
}

export function reidratarCronograma(bruto: CronogramaSerializado): CronogramaDoEvento {
  return { campanha: bruto.campanha, posts: bruto.posts.map(reidratarPost) }
}
