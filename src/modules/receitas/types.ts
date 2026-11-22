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
  /** Canal de venda por onde entrou (ingresso online, lista de promoter). */
  canalId: string | null
  ehBilheteria: boolean
  valorPrevistoCentavos: number
  valorRealizadoCentavos: number | null
  /** Quando o dinheiro deve cair. null = entrou na hora. */
  recebeEm: string | null
  /** Quando caiu de verdade. */
  recebidoEm: string | null
  ordem: number
}

/** Uma linha da fila "A receber": a receita e a festa de onde ela vem. */
export interface ContaAReceber extends ReceitaVisivel {
  recebeEm: string
  eventoNome: string
  eventoCor: string | null
}

/** Receita somada por canal de venda num período — a tela de Canais. */
export interface ReceitaPorCanal {
  canalId: string
  /** Σ do recebido. Receita ainda não recebida não entra. */
  recebidoCentavos: number
  /** Quantos lançamentos com valor recebido. */
  lancamentos: number
}

/** Receita recebida por categoria num período — a tela de Categorias. */
export interface ReceitaPorCategoria {
  categoriaId: string
  recebidoCentavos: number
}
