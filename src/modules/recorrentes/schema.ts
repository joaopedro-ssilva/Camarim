/**
 * Contratos do custo recorrente.
 *
 * Zod valida a entrada de SERVICE, não só de formulário. A mensagem que o
 * usuário lê no campo é literalmente a mesma que a rota devolveria.
 */
import { z } from 'zod'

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

export type EntradaCriarCustoRecorrente = z.infer<typeof criarCustoRecorrente>
export type EntradaAtualizarCustoRecorrente = z.infer<typeof atualizarCustoRecorrente>
export type FiltroRecorrentes = z.infer<typeof filtroRecorrentes>
