import { z } from 'zod'
import { PREVISTO, VALOR_FINAL } from '@/modules/relatorios/domain/cenario'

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
  pendente: 'Em aberto',
  pago: 'Pago',
}

/**
 * Como a conta foi paga. No banco é text + CHECK (constraints.sql), e não enum:
 * é lista que cresce com o mercado, e alterar enum em migration é desconfortável.
 */
export const FORMAS_PAGAMENTO = ['pix', 'transferencia', 'dinheiro', 'cartao', 'boleto'] as const
export const formaPagamento = z.enum(FORMAS_PAGAMENTO)
export type FormaPagamento = z.infer<typeof formaPagamento>

export const ROTULO_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  pix: 'Pix',
  transferencia: 'Transferência',
  dinheiro: 'Dinheiro',
  cartao: 'Cartão',
  boleto: 'Boleto',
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

/**
 * Registrar pagamento (design: Contas a pagar → "Registrar pagamento").
 *
 * `quitar` diz se este valor encerra a conta. Quem decide é a tela, que sabe
 * quanto está em aberto inclusive num custo PERCENTUAL (que depende da receita
 * calculada no cliente). O service ainda quita sozinho um custo fixo quando o
 * total pago alcança o devido, para a tela não conseguir deixar pendente uma
 * conta já paga por inteiro.
 */
export const registrarPagamento = z.object({
  valorCentavos: centavos.refine((valor) => valor > 0, 'o valor pago precisa ser maior que zero'),
  // Sem `\d` esta regex aceitava só a letra "d" e recusava toda data real — o
  // painel "Registrar pagamento" ficou quebrado de 5ad3398 até aqui. O teste em
  // schema.test.ts trava isso.
  dataPagamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida'),
  formaPagamento: formaPagamento.nullish().transform((valor) => valor ?? null),
  comprovanteNome: z
    .string()
    .trim()
    .max(200, 'nome de arquivo longo demais')
    .nullish()
    .transform((valor) => (valor ? valor : null)),
  quitar: z.boolean(),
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
export type EntradaRegistrarPagamento = z.input<typeof registrarPagamento>
export type FiltroCustos = z.infer<typeof filtroCustos>

/**
 * Como a tela CHAMA os dois cenarios de um custo.
 *
 * O conceito de orcado contra realizado e o segundo valor do produto e fica.
 * O vocabulario, nao: "orcado" e "realizado" sao palavras de contabilidade, e a
 * primeira pergunta do dono do produto ao ver a grade foi literalmente "o que
 * seria orcado e o que seria realizado?".
 *
 * As palavras moram num lugar so, em relatorios/domain/cenario.ts, porque o
 * mesmo par tem de valer em custos, receitas, Inicio e comparativo. Leia o
 * cabecalho de la: explica por que o lado do plano tem uma palavra unica e por
 * que "Pago" deixou de nomear o valor final do custo.
 *
 * Muda so o rotulo. Coluna, tipo e variavel continuam orcado/realizado, porque
 * o banco e o dominio sao a fonte da verdade e renomear la seria migration sem
 * ganho nenhum.
 */
export const ROTULO_CENARIO_CUSTO = {
  orcado: PREVISTO,
  realizado: VALOR_FINAL,
} as const
