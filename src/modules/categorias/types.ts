import type { NaturezaCategoria } from './schema'

/**
 * O que sai do módulo. Nunca devolvemos a linha crua do Drizzle para a
 * interface: `organizacaoId`, `criadoPor` e afins não têm o que fazer no
 * cliente, e expor a forma da tabela amarra a interface ao schema.
 */
export interface CategoriaVisivel {
  id: string
  nome: string
  natureza: NaturezaCategoria
  /** Slug da paleta de identidade. null = derivado do nome (lib/cores.ts). */
  cor: string | null
  ordem: number
  ativo: boolean
  /** Quantas linhas de custo ou receita usam esta categoria. */
  emUso: number
}
