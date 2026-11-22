/**
 * Contratos do custo recorrente.
 *
 * Zod valida a entrada de SERVICE, não só de formulário. A mensagem que o
 * usuário lê no campo é literalmente a mesma que a rota devolveria.
 */
import { z } from 'zod'
import { formaPagamento } from '@/modules/custos/schema'

const dataCivil = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')

const descricao = z
  .string()
  .trim()
  .min(1, 'diga o que é esse custo')
  .max(120, 'no máximo 120 caracteres')

/**
 * Dinheiro chega da tela em centavos inteiros, nunca em reais com vírgula.
 * A conversão acontece na borda (`centavosDeTexto`), antes de virar entrada.
 */
const valorCentavos = z
  .number()
  .int('valor em centavos precisa ser inteiro')
  .min(1, 'o valor precisa ser maior que zero')

const diaVencimento = z
  .number()
  .int()
  .min(1, 'o dia precisa estar entre 1 e 31')
  .max(31, 'o dia precisa estar entre 1 e 31')
  .nullable()

export const criarCustoRecorrente = z.object({
  categoriaId: z.uuid('escolha uma categoria'),
  descricao,
  valorCentavos,
  diaVencimento: diaVencimento.default(null),
  vigenciaInicio: dataCivil,
  vigenciaFim: dataCivil.nullable().default(null),
})

export const atualizarCustoRecorrente = z.object({
  categoriaId: z.uuid().optional(),
  descricao: descricao.optional(),
  valorCentavos: valorCentavos.optional(),
  diaVencimento: diaVencimento.optional(),
  vigenciaInicio: dataCivil.optional(),
  vigenciaFim: dataCivil.nullable().optional(),
  ativo: z.boolean().optional(),
})

export const filtroRecorrentes = z.object({
  incluirInativos: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

/** Primeiro dia do mês: é assim que uma competência é escrita. */
const competencia = z.string().regex(/^\d{4}-\d{2}-01$/, 'mês inválido')

/**
 * Pagar um mês de custo fixo. `dispensar` é "não houve este mês": encerra a conta
 * sem dinheiro, e por isso dispensa valor e data.
 */
export const pagarCompetencia = z.discriminatedUnion('dispensar', [
  z.object({ dispensar: z.literal(true), competencia }),
  z.object({
    dispensar: z.literal(false).default(false),
    competencia,
    valorCentavos: z
      .number()
      .int('valor em centavos precisa ser inteiro')
      .min(1, 'o valor pago precisa ser maior que zero')
      .max(1_000_000_000_000, 'valor fora da faixa'),
    dataPagamento: dataCivil,
    formaPagamento: formaPagamento.nullish().transform((valor) => valor ?? null),
    quitar: z.boolean(),
  }),
])

export type EntradaPagarCompetencia = z.input<typeof pagarCompetencia>
export type EntradaCriarCustoRecorrente = z.infer<typeof criarCustoRecorrente>
export type EntradaAtualizarCustoRecorrente = z.infer<typeof atualizarCustoRecorrente>
export type FiltroRecorrentes = z.infer<typeof filtroRecorrentes>
