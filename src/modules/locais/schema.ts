import { z } from 'zod'

/**
 * Contratos do cadastro de locais.
 *
 * Local é onde a festa acontece: a casa, o galpão, o clube. Era campo de texto
 * livre no evento, e virou cadastro porque a mesma casa se repete em dezenas de
 * eventos — redigitar contraria o valor central do produto, e "Galpão 7",
 * "Galpão 07" e "galpao 7" viravam três lugares diferentes.
 *
 * O endereço vem junto porque é o que o produtor manda para DJ, fornecedor e
 * público, e hoje ele procura isso no WhatsApp.
 */
const nome = z
  .string()
  .trim()
  .min(1, 'dê um nome ao local')
  .max(120, 'no máximo 120 caracteres')

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `no máximo ${max} caracteres`)
    .transform((valor) => (valor === '' ? null : valor))
    .nullish()
    .transform((valor) => valor ?? null)

/**
 * Capacidade do LOCAL, que é a lotação física.
 *
 * Diferente da capacidade do evento, que pode ser menor: metade da casa, área
 * VIP fechada. Esta só sugere aquela quando a do evento está vazia.
 */
const capacidade = z
  .number()
  .int('capacidade precisa ser um número inteiro')
  .min(0, 'capacidade não pode ser negativa')
  .max(1_000_000, 'capacidade fora da faixa')
  .nullish()
  .transform((valor) => valor ?? null)

export const criarLocal = z.object({
  nome,
  endereco: textoOpcional(300),
  capacidade,
  observacoes: textoOpcional(1000),
})

export const atualizarLocal = z.object({
  nome: nome.optional(),
  endereco: textoOpcional(300).optional(),
  capacidade: capacidade.optional(),
  observacoes: textoOpcional(1000).optional(),
  ativo: z.boolean().optional(),
})

export const filtroLocais = z.object({
  incluirInativos: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarLocal = z.infer<typeof criarLocal>
export type EntradaAtualizarLocal = z.infer<typeof atualizarLocal>
export type FiltroLocais = z.infer<typeof filtroLocais>
