export interface ReceitaVisivel {
  id: string
  eventoId: string
  categoriaId: string
  categoriaNome: string
  /** Cor da categoria, para o ponto na linha. */
  categoriaCor: string | null
  descricao: string
  ehBilheteria: boolean
  valorPrevistoCentavos: number
  valorRealizadoCentavos: number | null
  ordem: number
}
