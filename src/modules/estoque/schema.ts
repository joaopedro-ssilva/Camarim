import { z } from 'zod'

/**
 * Contratos do estoque (docs/ESTOQUE.md).
 *
 * Quantidade é INTEIRA, como dinheiro em centavos: garrafa aberta é perda ou fica
 * de fora, e quem precisa de fração cadastra a unidade menor (a lata, a dose).
 */
export const GRUPOS_DE_ITEM = ['bebida', 'descartavel', 'outro'] as const
export type GrupoDeItem = (typeof GRUPOS_DE_ITEM)[number]

export const ROTULO_GRUPO: Record<GrupoDeItem, string> = {
  bebida: 'Bebida',
  descartavel: 'Descartável',
  outro: 'Outros',
}

export const UNIDADES = ['garrafa', 'lata', 'fardo', 'caixa', 'pacote', 'unidade'] as const
export type Unidade = (typeof UNIDADES)[number]

export const ROTULO_UNIDADE: Record<Unidade, { um: string; varios: string }> = {
  garrafa: { um: 'garrafa', varios: 'garrafas' },
  lata: { um: 'lata', varios: 'latas' },
  fardo: { um: 'fardo', varios: 'fardos' },
  caixa: { um: 'caixa', varios: 'caixas' },
  pacote: { um: 'pacote', varios: 'pacotes' },
  unidade: { um: 'unidade', varios: 'unidades' },
}

export const TIPOS_DE_MOVIMENTO = ['compra', 'sobra', 'uso', 'perda', 'ajuste'] as const
export type TipoDeMovimento = (typeof TIPOS_DE_MOVIMENTO)[number]

export const ROTULO_MOVIMENTO: Record<TipoDeMovimento, string> = {
  compra: 'Compra',
  sobra: 'Sobra de festa',
  uso: 'Levado para festa',
  perda: 'Perda ou quebra',
  ajuste: 'Contagem',
}

const nome = z.string().trim().min(1, 'dê um nome ao item').max(120, 'no máximo 120 caracteres')

const inteiroOpcional = (rotulo: string, maximo: number) =>
  z
    .number()
    .int(`${rotulo} precisa ser um número inteiro`)
    .min(0, `${rotulo} não pode ser negativo`)
    .max(maximo, `${rotulo} fora da faixa`)
    .nullish()
    .transform((valor) => valor ?? null)

const custoReferenciaCentavos = inteiroOpcional('o preço', 100_000_000)
const estoqueMinimo = inteiroOpcional('o mínimo', 1_000_000)

export const criarItem = z.object({
  nome,
  grupo: z.enum(GRUPOS_DE_ITEM),
  unidade: z.enum(UNIDADES),
  custoReferenciaCentavos,
  estoqueMinimo,
})

export const atualizarItem = z.object({
  nome: nome.optional(),
  grupo: z.enum(GRUPOS_DE_ITEM).optional(),
  unidade: z.enum(UNIDADES).optional(),
  custoReferenciaCentavos: custoReferenciaCentavos.optional(),
  estoqueMinimo: estoqueMinimo.optional(),
  ativo: z.boolean().optional(),
})

export const filtroDeItens = z.object({
  incluirInativos: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
const observacao = z
  .string()
  .trim()
  .max(300, 'no máximo 300 caracteres')
  .nullish()
  .transform((valor) => (valor ? valor : null))
const quantidade = z
  .number()
  .int('a quantidade precisa ser um número inteiro')
  .min(1, 'a quantidade precisa ser maior que zero')
  .max(1_000_000, 'quantidade fora da faixa')

/**
 * O que se lança pela tela Estoque. `uso` e `sobra` não entram: esses são da
 * folha da festa, que tem uma linha por item. Contagem recebe o número CONTADO,
 * e quem calcula a diferença é o servidor, dentro da transação.
 */
export const registrarMovimento = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('compra'),
    itemId: z.string().uuid(),
    quantidade,
    dia,
    observacao,
    /** Preço por unidade nesta compra: vira o custo de referência do item. */
    custoUnitarioCentavos: custoReferenciaCentavos,
  }),
  z.object({ tipo: z.literal('perda'), itemId: z.string().uuid(), quantidade, dia, observacao }),
  z.object({
    tipo: z.literal('ajuste'),
    itemId: z.string().uuid(),
    contado: z
      .number()
      .int('a contagem precisa ser um número inteiro')
      .min(0, 'a contagem não pode ser negativa')
      .max(1_000_000, 'contagem fora da faixa'),
    dia,
    observacao,
  }),
])

const quantidadeDaFolha = z
  .number()
  .int('use números inteiros')
  .min(0, 'não pode ser negativo')
  .max(1_000_000, 'quantidade fora da faixa')

export const salvarFolha = z.object({
  linhas: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        levado: quantidadeDaFolha,
        sobrou: quantidadeDaFolha,
      }),
    )
    .max(500, 'itens demais de uma vez')
    .refine((linhas) => new Set(linhas.map((linha) => linha.itemId)).size === linhas.length, {
      message: 'o mesmo item apareceu duas vezes',
    }),
})

export type EntradaCriarItem = z.input<typeof criarItem>
export type EntradaAtualizarItem = z.input<typeof atualizarItem>
export type EntradaRegistrarMovimento = z.input<typeof registrarMovimento>
export type EntradaSalvarFolha = z.input<typeof salvarFolha>
