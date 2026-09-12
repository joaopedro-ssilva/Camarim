import { z } from 'zod'

/**
 * Canal de post é cadastro livre: o usuário escreve "Stories", "Close Friends",
 * "lista do WhatsApp". Nada de enum fechado — a especificação é explícita em
 * "criado livremente pelo usuário".
 */
const nome = z.string().trim().min(1, 'dê um nome ao canal').max(40, 'no máximo 40 caracteres')

export const criarCanal = z.object({ nome })

export const atualizarCanal = z.object({
  nome: nome.optional(),
  ativo: z.boolean().optional(),
})

export const reordenarCanais = z.object({
  ids: z.array(z.uuid()).min(1, 'nada para reordenar'),
})

export const filtroCanais = z.object({
  incluirInativos: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarCanal = z.infer<typeof criarCanal>
export type EntradaAtualizarCanal = z.infer<typeof atualizarCanal>
export type EntradaReordenarCanais = z.infer<typeof reordenarCanais>
export type FiltroCanais = z.infer<typeof filtroCanais>
