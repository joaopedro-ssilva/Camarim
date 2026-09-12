export interface ReceitaVisivel {
  id: string
  eventoId: string
  categoriaId: string
  categoriaNome: string
  /** Cor da categoria, para o ponto na linha. */
  categoriaCor: string | null
  descricao: string
  /** Quem comprou. Só usado em venda externa; null nas receitas agregadas. */
  comprador: string | null
  /** Anotação livre e longa da venda: lista de nomes, combinado, contexto. */
  observacoes: string | null
  ehBilheteria: boolean
  valorPrevistoCentavos: number
  valorRealizadoCentavos: number | null
  ordem: number
}
