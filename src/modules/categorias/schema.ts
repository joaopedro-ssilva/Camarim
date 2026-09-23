/**
 * Contratos de entrada e saída do módulo de categorias.
 *
 * Zod valida a entrada de SERVICE, não só de formulário (seção 9). O formulário
 * usa o mesmo contrato via @hookform/resolvers, então a mensagem que o usuário
 * lê no campo e a que a rota devolveria são literalmente a mesma frase.
 */
import { z } from 'zod'
import { CORES_DE_IDENTIDADE } from '@/lib/cores'

export const naturezaCategoria = z.enum(['custo', 'receita'])
export type NaturezaCategoria = z.infer<typeof naturezaCategoria>

export const ROTULO_NATUREZA: Record<NaturezaCategoria, string> = {
  custo: 'custo',
  receita: 'receita',
}

/**
 * Onde uma categoria de CUSTO pode ser usada (design system, tela de
 * Categorias, coluna "Uso"): na grade do evento, no custo fixo mensal, ou nos
 * dois. Filtra as opções de cada formulário. No banco é text + CHECK.
 */
export const USOS_CATEGORIA = ['evento', 'fixo', 'ambos'] as const
export const usoCategoria = z.enum(USOS_CATEGORIA)
export type UsoCategoria = z.infer<typeof usoCategoria>

export const ROTULO_USO: Record<UsoCategoria, string> = {
  evento: 'Evento',
  fixo: 'Fixo',
  ambos: 'Evento e fixo',
}

/** Serve no evento? Serve no custo fixo? Uma pergunta, uma função. */
export function servePara(uso: UsoCategoria, onde: 'evento' | 'fixo'): boolean {
  return uso === 'ambos' || uso === onde
}

const nome = z
  .string()
  .trim()
  .min(1, 'dê um nome à categoria')
  .max(60, 'no máximo 60 caracteres')

const cor = z.enum(CORES_DE_IDENTIDADE).nullish()

/**
 * A categoria de receita onde a venda externa nasce.
 *
 * ## Por que ela é FIXA e não apagável
 *
 * Venda externa é receita, e toda receita precisa de categoria (a coluna é NOT
 * NULL). Antes, a aba de vendas escolhia "a primeira categoria que não é
 * bilheteria" para o lançamento novo — o que jogava camarote dentro de "Bar" se
 * Bar viesse primeiro, e obrigava o usuário a corrigir depois.
 *
 * Com uma categoria própria, a venda nasce no lugar certo sem ninguém escolher
 * nada. Ela é criada SOB DEMANDA, na primeira venda registrada: cadastro que
 * nasce cheio de linha que ninguém pediu é cadastro que o usuário aprende a
 * ignorar.
 *
 * Não é apagável enquanto existir venda nela — a regra normal já desativa
 * categoria em uso, mas esta merece mensagem própria, porque apagá-la deixaria
 * a aba de vendas sem onde lançar.
 *
 * O nome mora aqui, e não escrito nas telas, pelo mesmo motivo de todo rótulo
 * de domínio (seção 8): quem renomeia edita uma linha.
 */
export const NOME_CATEGORIA_VENDA_EXTERNA = 'Vendas externas'

export const criarCategoria = z.object({
  nome,
  natureza: naturezaCategoria,
  cor,
  /**
   * Só faz sentido com `natureza: 'receita'`.
   *
   * Não é validado contra a natureza de propósito: um `refine` cruzado aqui
   * daria erro de formulário em algo que o usuário não pode ver nem corrigir
   * (a natureza é escolhida pela aba em que ele está). Em categoria de custo o
   * valor fica false e é ignorado por quem calcula.
   */
  ehBilheteria: z.boolean().default(false),
  uso: usoCategoria.default('evento'),
})

export const atualizarCategoria = z.object({
  nome: nome.optional(),
  cor,
  ehBilheteria: z.boolean().optional(),
  uso: usoCategoria.optional(),
  ativo: z.boolean().optional(),
})

/** Reordenação por arrastar: o cliente manda a ordem inteira de uma vez. */
export const reordenarCategorias = z.object({
  natureza: naturezaCategoria,
  ids: z.array(z.uuid()).min(1, 'nada para reordenar'),
})

export const filtroCategorias = z.object({
  natureza: naturezaCategoria.optional(),
  incluirInativas: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarCategoria = z.input<typeof criarCategoria>
export type EntradaAtualizarCategoria = z.infer<typeof atualizarCategoria>
export type EntradaReordenarCategorias = z.infer<typeof reordenarCategorias>
export type FiltroCategorias = z.infer<typeof filtroCategorias>
