import { z } from 'zod'
import { CORES_DE_IDENTIDADE } from '@/lib/cores'

/**
 * Contratos do evento.
 *
 * Ponto crítico: as datas chegam como HORA LOCAL ('2026-09-11T22:00'), do jeito
 * que saem de um <input type="datetime-local">. O service converte para UTC
 * usando o fuso da ORGANIZAÇÃO, nunca o do navegador — quem edita o evento de
 * um cliente enquanto viaja não pode deslocar o horário da festa.
 */
export const statusEvento = z.enum(['rascunho', 'planejado', 'confirmado', 'realizado', 'cancelado'])
export type StatusEvento = z.infer<typeof statusEvento>

/**
 * Rótulo de status em caixa de frase. A regra de caixa vale para etiqueta como
 * vale para qualquer outro texto de interface — ver a seção 8 do CLAUDE.md, que
 * substitui a regra de caixa da especificação.
 */
/** Cor de identidade: paleta fechada. Ver lib/cores.ts. */
export const corDeIdentidade = z.enum(CORES_DE_IDENTIDADE)

export const ROTULO_STATUS: Record<StatusEvento, string> = {
  rascunho: 'Rascunho',
  planejado: 'Planejado',
  confirmado: 'Confirmado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

const dataHoraLocal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, 'data e hora inválidas')

const percentual = z
  .union([z.string(), z.number()])
  .transform((valor) => (typeof valor === 'number' ? valor.toFixed(2) : valor.trim()))
  .refine((valor) => /^\d{1,3}([.,]\d{1,2})?$/.test(valor), 'percentual inválido')
  .refine((valor) => Number(valor.replace(',', '.')) <= 100, 'percentual não pode passar de 100')

const inteiroOpcional = (max: number) =>
  z
    .number()
    .int('use um número inteiro')
    .min(0, 'não pode ser negativo')
    .max(max, `no máximo ${max}`)
    .nullish()
    .transform((valor) => valor ?? null)

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `no máximo ${max} caracteres`)
    .transform((valor) => (valor === '' ? null : valor))
    .nullish()
    .transform((valor) => valor ?? null)

export const criarEvento = z
  .object({
    nome: z.string().trim().min(1, 'dê um nome ao evento').max(120, 'no máximo 120 caracteres'),
    cor: corDeIdentidade.nullish(),
    /*
     * O local deixou de ser texto e virou referência ao cadastro.
     *
     * `nullish` porque evento sem local é válido: a casa costuma ser fechada
     * depois do nome e da data. O que não pode é apontar para um id de outra
     * organização — o service confere isso, e o RLS recusaria de qualquer jeito.
     */
    localId: z.uuid('escolha um local').nullish().transform((valor) => valor ?? null),
    dataInicioLocal: dataHoraLocal,
    dataFimLocal: dataHoraLocal,
    capacidade: inteiroOpcional(1_000_000),
    percentualImposto: percentual.default('0'),
    observacoes: textoOpcional(2000),
  })
  .refine((dados) => dados.dataFimLocal > dados.dataInicioLocal, {
    // Comparação de string ISO funciona porque o formato é ordenável.
    message: 'o fim precisa vir depois do início',
    path: ['dataFimLocal'],
  })

export const atualizarEvento = z
  .object({
    nome: z.string().trim().min(1, 'dê um nome ao evento').max(120).optional(),
    cor: corDeIdentidade.nullish(),
    localId: z
      .uuid('escolha um local')
      .nullish()
      .transform((valor) => valor ?? null)
      .optional(),
    dataInicioLocal: dataHoraLocal.optional(),
    dataFimLocal: dataHoraLocal.optional(),
    capacidade: inteiroOpcional(1_000_000).optional(),
    percentualImposto: percentual.optional(),
    status: statusEvento.optional(),
    publicoPagante: inteiroOpcional(1_000_000).optional(),
    publicoCortesia: inteiroOpcional(1_000_000).optional(),
    observacoes: textoOpcional(2000).optional(),
  })
  .refine(
    (dados) =>
      dados.dataInicioLocal === undefined ||
      dados.dataFimLocal === undefined ||
      dados.dataFimLocal > dados.dataInicioLocal,
    { message: 'o fim precisa vir depois do início', path: ['dataFimLocal'] },
  )

/**
 * Duplicar evento. A funcionalidade mais importante do produto: o formulário
 * já vem preenchido com os dados da origem e a data sugerida da semana
 * seguinte, e o usuário só confirma.
 */
export const duplicarEvento = z.object({
  origemId: z.uuid(),
  nome: z.string().trim().min(1, 'dê um nome ao evento').max(120),
  cor: corDeIdentidade.nullish(),
  localId: z.uuid().nullish().transform((valor) => valor ?? null),
  dataInicioLocal: dataHoraLocal,
  dataFimLocal: dataHoraLocal,
  capacidade: inteiroOpcional(1_000_000),
  percentualImposto: percentual,
  /** Levar junto a campanha e os posts planejados, deslocando as datas. */
  copiarCronograma: z.boolean().default(true),
})

export const filtroEventos = z.object({
  status: statusEvento.optional(),
  /** Dia civil no fuso da organização: '2026-09-01'. */
  de: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
    .optional(),
  ate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')
    .optional(),
  busca: z.string().trim().max(80).optional(),
  incluirArquivados: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarEvento = z.infer<typeof criarEvento>
export type EntradaAtualizarEvento = z.infer<typeof atualizarEvento>
export type EntradaDuplicarEvento = z.infer<typeof duplicarEvento>
export type FiltroEventos = z.infer<typeof filtroEventos>
