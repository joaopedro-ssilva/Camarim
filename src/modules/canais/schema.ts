import { z } from 'zod'

/**
 * Canal de post é cadastro livre: o usuário escreve "Stories", "Close Friends",
 * "lista do WhatsApp". Nada de enum fechado — a especificação é explícita em
 * "criado livremente pelo usuário".
 */
/**
 * Venda ou divulgação (design system, tela de Canais). No banco é text + CHECK.
 */
export const TIPOS_CANAL = ['venda', 'divulgacao'] as const
export const tipoCanal = z.enum(TIPOS_CANAL)
export type TipoCanal = z.infer<typeof tipoCanal>

export const ROTULO_TIPO_CANAL: Record<TipoCanal, string> = {
  venda: 'Venda',
  divulgacao: 'Divulgação',
}

/** Taxa ou comissão: '8', '8,5', '10.00'. Vira bps no service. */
const taxa = z
  .union([z.string(), z.number()])
  .transform((valor) => (typeof valor === 'number' ? valor.toFixed(2) : valor.trim() || '0'))
  .refine((valor) => /^\d{1,3}([.,]\d{1,2})?$/.test(valor), 'taxa inválida')
  .refine((valor) => Number(valor.replace(',', '.')) <= 100, 'a taxa não pode passar de 100%')

const nome = z.string().trim().min(1, 'dê um nome ao canal').max(40, 'no máximo 40 caracteres')

/**
 * Texto opcional em que string vazia do formulário vira null no banco.
 *
 * Mesma forma do helper de `pessoas/schema.ts`, e de propósito: campo de
 * contato vazio precisa gravar null, não '', senão a tela mostra um link para
 * lugar nenhum e o índice único de uma futura coluna reclamaria de duas strings
 * vazias diferentes de null.
 */
const contatoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `no máximo ${max} caracteres`)
    .transform((valor) => (valor === '' ? null : valor))
    .nullish()
    .transform((valor) => valor ?? null)

/**
 * O @ do perfil, sem o arroba.
 *
 * O arroba é removido na entrada porque ele é decoração de apresentação: a tela
 * escreve o "@" e o link monta `instagram.com/<valor>`. Guardar "@casa" faria a
 * URL virar `instagram.com/@casa`, que funciona por acidente hoje e não é
 * contrato de ninguém.
 */
const arroba = contatoOpcional(60).transform((valor) =>
  valor === null ? null : valor.replace(/^@+/, ''),
)

export const criarCanal = z.object({
  nome,
  tipo: tipoCanal.default('divulgacao'),
  taxa: taxa.default('0'),
  instagram: arroba,
  telefone: contatoOpcional(30),
})

export const atualizarCanal = z.object({
  nome: nome.optional(),
  tipo: tipoCanal.optional(),
  taxa: taxa.optional(),
  instagram: arroba.optional(),
  telefone: contatoOpcional(30).optional(),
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

export type EntradaCriarCanal = z.input<typeof criarCanal>
export type EntradaAtualizarCanal = z.input<typeof atualizarCanal>
export type EntradaReordenarCanais = z.infer<typeof reordenarCanais>
export type FiltroCanais = z.infer<typeof filtroCanais>
