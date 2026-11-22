import type { DataISO } from '@/lib/dates'
import type { FormaPagamento } from '@/modules/custos/schema'
import type { PagamentoVisivel } from '@/modules/custos/types'

/**
 * O que sai do módulo. Nunca a linha crua do Drizzle: `organizacaoId` e
 * `criadoPor` não têm o que fazer no cliente, e expor a forma da tabela amarra
 * a interface ao schema.
 *
 * Datas aqui são dia civil (`'AAAA-MM-DD'`), não `Date`. Vigência de custo
 * mensal não tem hora, e transformá-la em instante só criaria fuso para errar.
 * Como não há `Date`, este módulo não precisa de `wire.ts`.
 */
export interface CustoRecorrenteVisivel {
  id: string
  categoriaId: string
  categoriaNome: string
  categoriaCor: string | null
  descricao: string
  valorCentavos: number
  /** null = despesa do mês sem data marcada. */
  diaVencimento: number | null
  vigenciaInicio: DataISO
  /** null = ainda vigente. */
  vigenciaFim: DataISO | null
  ativo: boolean
  /** Primeiro mês que a fila de Contas a pagar cobra. */
  pagarDesde: DataISO
}

/** Uma linha do livro, de um mês de custo fixo. */
export interface PagamentoDeMes extends PagamentoVisivel {
  custoRecorrenteId: string
  competencia: DataISO
  forma: FormaPagamento | null
}

/** "Aluguel de novembro": um mês de custo fixo que ainda não foi encerrado. */
export interface ContaFixaVisivel {
  /** `custo:competência`. Identifica a linha na fila, que não existe no banco. */
  chave: string
  custoRecorrenteId: string
  competencia: DataISO
  descricao: string
  categoriaId: string
  categoriaNome: string
  categoriaCor: string | null
  dataVencimento: DataISO | null
  valorCentavos: number
  pagoCentavos: number
  emAbertoCentavos: number
  pagamentos: PagamentoVisivel[]
}
