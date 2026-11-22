import type { GrupoDeItem, TipoDeMovimento, Unidade } from './schema'

export interface ItemVisivel {
  id: string
  nome: string
  grupo: GrupoDeItem
  unidade: Unidade
  custoReferenciaCentavos: number | null
  estoqueMinimo: number | null
  ativo: boolean
  /** Soma do livro inteiro. Nunca é coluna. */
  saldo: number
  /** Dia do movimento mais recente; null em item sem nenhum. */
  ultimoDia: string | null
}

export interface MovimentoVisivel {
  id: string
  itemId: string
  tipo: TipoDeMovimento
  /** Com sinal: entrada positiva, saída negativa. */
  quantidade: number
  dia: string
  observacao: string | null
  eventoId: string | null
  eventoNome: string | null
  autorNome: string | null
}

/** Uma linha da folha da festa: o item, o saldo e o que já foi anotado aqui. */
export interface LinhaDaFolha {
  itemId: string
  nome: string
  grupo: GrupoDeItem
  unidade: Unidade
  saldo: number
  levado: number
  sobrou: number
}
