import type { DataISO } from '@/lib/dates'
import type { StatusPost } from './schema'

/**
 * O que sai do módulo.
 *
 * `dataHora` é `Date` e por isso este módulo TEM `wire.ts`: ao atravessar o
 * JSON vira string, e o componente não pode ver os dois formatos. Ver lib/wire.
 */
export interface PostVisivel {
  id: string
  campanhaId: string
  canalId: string
  canalNome: string
  dataHora: Date
  /** Dia civil do post no fuso da organização. É por ele que a grade agrupa. */
  dia: DataISO
  titulo: string | null
  observacao: string | null
  status: StatusPost
}

export interface CampanhaVisivel {
  id: string
  eventoId: string
  nome: string | null
  dataInicio: DataISO
  dataFim: DataISO
}

/** O que a tela do cronograma recebe de uma vez. */
export interface CronogramaDoEvento {
  campanha: CampanhaVisivel | null
  posts: PostVisivel[]
}
