import type { DataISO } from '@/lib/dates'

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
  descricao: string
  valorCentavos: number
  /** null = despesa do mês sem data marcada. */
  diaVencimento: number | null
  vigenciaInicio: DataISO
  /** null = ainda vigente. */
  vigenciaFim: DataISO | null
  ativo: boolean
}
