import { z } from 'zod'

/**
 * Contratos da linha de receita.
 *
 * A marca de bilheteria NÃO está aqui: ela é da categoria (ver
 * `db/schema/cadastros.ts`). Só o que é bilheteria
 * entra no ticket médio e no ponto de equilíbrio. Bar, camarote e patrocínio
 * são "outras receitas" e abatem o custo fixo antes de exigir público.
 */
const centavos = z
  .number()
  .int('valor precisa estar em centavos inteiros')
  .min(-1_000_000_000_000, 'valor fora da faixa')
  .max(1_000_000_000_000, 'valor fora da faixa')

const textoLongo = z
  .string()
  .trim()
  .max(2000, 'no maximo 2000 caracteres')
  .transform((valor) => (valor === '' ? null : valor))
  .nullish()
  .transform((valor) => valor ?? null)

const textoCurto = z
  .string()
  .trim()
  .max(120, 'no maximo 120 caracteres')
  .transform((valor) => (valor === '' ? null : valor))
  .nullish()
  .transform((valor) => valor ?? null)

export const criarReceita = z.object({
  eventoId: z.uuid(),
  categoriaId: z.uuid('escolha uma categoria'),
  descricao: z.string().trim().min(1, 'descreva a receita').max(160, 'no máximo 160 caracteres'),
  comprador: textoCurto,
  observacoes: textoLongo,
  canalId: z.uuid().nullish().transform((valor) => valor ?? null),
  valorPrevistoCentavos: centavos.default(0),
  valorRealizadoCentavos: centavos.nullish().optional(),
})

export const atualizarReceita = z.object({
  categoriaId: z.uuid().optional(),
  descricao: z.string().trim().min(1, 'descreva a receita').max(160).optional(),
  comprador: textoCurto.optional(),
  observacoes: textoLongo.optional(),
  canalId: z.uuid().nullable().optional(),
  valorPrevistoCentavos: centavos.optional(),
  /** null limpa o realizado, devolvendo a linha ao estado "não preenchido". */
  valorRealizadoCentavos: centavos.nullish().optional(),
})

export const reordenarReceitas = z.object({
  eventoId: z.uuid(),
  ids: z.array(z.uuid()).min(1, 'nada para reordenar'),
})

export type EntradaCriarReceita = z.infer<typeof criarReceita>
export type EntradaAtualizarReceita = z.infer<typeof atualizarReceita>
export type EntradaReordenarReceitas = z.infer<typeof reordenarReceitas>

/**
 * Como a tela CHAMA os dois cenarios de uma receita.
 *
 * Em receita o par certo nao e previsto/pago e sim esperado/recebido: dinheiro
 * que entra se recebe, nao se paga. Ver ROTULO_CENARIO_CUSTO em
 * modules/custos/schema.ts para o porque da troca de vocabulario.
 */
export const ROTULO_CENARIO_RECEITA = {
  orcado: "Esperado",
  realizado: "Recebido",
} as const
