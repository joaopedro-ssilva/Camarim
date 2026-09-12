import type { TipoPessoa } from './schema'

export interface PessoaVisivel {
  id: string
  nome: string
  tipos: TipoPessoa[]
  telefone: string | null
  email: string | null
  instagram: string | null
  valorPadraoCentavos: number | null
  chavePix: string | null
  observacoes: string | null
  ativo: boolean
  /** Em quantas linhas de custo esta pessoa aparece. Decide exclusão x anonimização. */
  emUso: number
}

/** Item enxuto para a seleção de pessoa dentro da grade de custos. */
export interface PessoaParaSelecao {
  id: string
  nome: string
  valorPadraoCentavos: number | null
}

export type ResultadoExclusao =
  | { acao: 'excluida' }
  | { acao: 'anonimizada'; vinculos: number }
