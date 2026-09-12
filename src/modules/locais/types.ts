/**
 * O que sai do módulo de locais.
 *
 * Nunca devolvemos a linha crua do Drizzle: `organizacaoId` e `criadoPor` não
 * têm o que fazer no cliente, e expor a forma da tabela amarra a interface ao
 * schema.
 */
export interface LocalVisivel {
  id: string
  nome: string
  endereco: string | null
  /** Lotação física do lugar. Sugere a do evento, nunca a substitui. */
  capacidade: number | null
  observacoes: string | null
  ordem: number
  ativo: boolean
  /** Quantos eventos acontecem aqui. Bloqueia exclusão. */
  emUso: number
}
