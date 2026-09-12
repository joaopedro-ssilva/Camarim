import { z } from 'zod'

/**
 * Contratos da linha de custo.
 *
 * A grade edita célula a célula e manda PATCH da linha isolada (seção 9), então
 * `atualizarCusto` é todo opcional — mas nunca aceita `eventoId` nem
 * `organizacaoId`: mover custo de evento não é edição de célula, e organização
 * vem da sessão (regra inviolável nº 4).
 */
export const tipoValorCusto = z.enum(['fixo', 'percentual'])
export type TipoValorCusto = z.infer<typeof tipoValorCusto>

export const statusPagamento = z.enum(['pendente', 'pago'])
export type StatusPagamento = z.infer<typeof statusPagamento>

export const ROTULO_TIPO_VALOR: Record<TipoValorCusto, string> = {
  fixo: 'Valor fixo',
  percentual: '% da receita',
}

export const ROTULO_STATUS_PAGAMENTO: Record<StatusPagamento, string> = {
  pendente: 'Pendente',
  pago: 'Pago',
}

const dataCivil = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
  .nullish()
  .transform((valor) => valor ?? null)

const centavos = z
  .number()
  .int('valor precisa estar em centavos inteiros')
  .min(-1_000_000_000_000, 'valor fora da faixa')
  .max(1_000_000_000_000, 'valor fora da faixa')

const percentual = z
  .union([z.string(), z.number()])
  .transform((valor) => (typeof valor === 'number' ? valor.toFixed(2) : valor.trim()))
  .refine((valor) => /^\d{1,3}([.,]\d{1,2})?$/.test(valor), 'percentual inválido')
  .refine((valor) => Number(valor.replace(',', '.')) <= 100, 'percentual não pode passar de 100')

export const criarCusto = z.object({
  eventoId: z.uuid(),
  categoriaId: z.uuid('escolha uma categoria'),
  pessoaId: z.uuid().nullish().transform((valor) => valor ?? null),
  descricao: z.string().trim().min(1, 'descreva o custo').max(160, 'no máximo 160 caracteres'),
  tipoValor: tipoValorCusto.default('fixo'),
  valorOrcadoCentavos: centavos.default(0),
  percentual: percentual.default('0'),
  dataVencimento: dataCivil,
})

export const atualizarCusto = z.object({
  categoriaId: z.uuid().optional(),
  pessoaId: z.uuid().nullable().optional(),
  descricao: z.string().trim().min(1, 'descreva o custo').max(160).optional(),
  tipoValor: tipoValorCusto.optional(),
  valorOrcadoCentavos: centavos.optional(),
  percentual: percentual.optional(),
  /** null limpa o realizado, devolvendo a linha ao estado "não preenchido". */
  valorRealizadoCentavos: centavos.nullish().optional(),
  statusPagamento: statusPagamento.optional(),
  dataVencimento: dataCivil.optional(),
  dataPagamento: dataCivil.optional(),
})

export const reordenarCustos = z.object({
  eventoId: z.uuid(),
  ids: z.array(z.uuid()).min(1, 'nada para reordenar'),
})

/** Marcar como pago em um clique, com a data de hoje e editável depois. */
export const marcarPagamento = z.object({
  pago: z.boolean(),
  dataPagamento: dataCivil.optional(),
})

export const filtroCustos = z.object({
  eventoId: z.uuid().optional(),
  statusPagamento: statusPagamento.optional(),
  /** Só as pendências, ordenadas por vencimento: a tela de contas a pagar. */
  apenasEmAberto: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarCusto = z.infer<typeof criarCusto>
export type EntradaAtualizarCusto = z.infer<typeof atualizarCusto>
export type EntradaReordenarCustos = z.infer<typeof reordenarCustos>
export type EntradaMarcarPagamento = z.infer<typeof marcarPagamento>
export type FiltroCustos = z.infer<typeof filtroCustos>

/**
 * Como a tela CHAMA os dois cenarios de um custo.
 *
 * O conceito de orcado contra realizado e o segundo valor do produto e fica.
 * O vocabulario, nao: "orcado" e "realizado" sao palavras de contabilidade, e a
 * primeira pergunta do dono do produto ao ver a grade foi literalmente "o que
 * seria orcado e o que seria realizado?". Ninguem pergunta o que e "pago".
 *
 * Muda so o rotulo. Coluna, tipo e variavel continuam orcado/realizado, porque
 * o banco e o dominio sao a fonte da verdade e renomear la seria migration sem
 * ganho nenhum.
 */
export const ROTULO_CENARIO_CUSTO = {
  orcado: "Previsto",
  realizado: "Pago",
} as const
