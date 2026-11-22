import { z } from 'zod'
import { PREVISTO, RECEBIDO } from '@/modules/relatorios/domain/cenario'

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

const diaCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')

export const criarReceita = z.object({
  eventoId: z.uuid(),
  categoriaId: z.uuid('escolha uma categoria'),
  descricao: z.string().trim().min(1, 'descreva a receita').max(160, 'no máximo 160 caracteres'),
  comprador: textoCurto,
  observacoes: textoLongo,
  canalId: z.uuid().nullish().transform((valor) => valor ?? null),
  valorPrevistoCentavos: centavos.default(0),
  valorRealizadoCentavos: centavos.nullish().optional(),
  /** Venda que só cai depois: repasse da plataforma, sinal, fiado. */
  recebeEm: diaCivil.nullish().transform((valor) => valor ?? null),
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
  /** null tira o prazo: a receita volta a contar como entrada na hora. */
  recebeEm: diaCivil.nullable().optional(),
  /** null é "ainda não caiu". */
  recebidoEm: diaCivil.nullable().optional(),
  /** "Receber" da grade: caiu hoje, no fuso da organização, que só o servidor sabe. */
  caiuHoje: z.literal(true).optional(),
})

/** "Caiu": quanto entrou de verdade (a plataforma desconta taxa) e em que dia. */
export const registrarRecebimento = z.object({
  valorCentavos: centavos.refine((valor) => valor > 0, 'o valor recebido precisa ser maior que zero'),
  dia: diaCivil,
})

export const reordenarReceitas = z.object({
  eventoId: z.uuid(),
  ids: z.array(z.uuid()).min(1, 'nada para reordenar'),
})

export type EntradaCriarReceita = z.input<typeof criarReceita>
export type EntradaAtualizarReceita = z.infer<typeof atualizarReceita>
export type EntradaRegistrarRecebimento = z.infer<typeof registrarRecebimento>
export type EntradaReordenarReceitas = z.infer<typeof reordenarReceitas>

/**
 * Como a tela CHAMA os dois cenarios de uma receita.
 *
 * O lado do plano e a MESMA palavra do custo — "Previsto" —, porque e ali que
 * a confusao morava: antes o Inicio dizia "Orcado", custos diziam "Previsto" e
 * receitas diziam "Esperado", tres palavras para uma ideia.
 *
 * O lado do que aconteceu, nao: dinheiro que entra se RECEBE, nao se paga.
 * Ver relatorios/domain/cenario.ts para o raciocinio inteiro.
 */
export const ROTULO_CENARIO_RECEITA = {
  orcado: PREVISTO,
  realizado: RECEBIDO,
} as const
