/**
 * Custos que não pertencem a um evento: aluguel, contador, software.
 * Entram na apuração mensal, nunca no resultado de um evento — a especificação
 * exclui rateio de custo entre eventos do MVP, de propósito.
 *
 * E o livro de pagamentos, que serve aos dois tipos de conta.
 */
import { sql } from 'drizzle-orm'
import { bigint, boolean, check, date, index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core'
import { categoria } from './cadastros'
import { colunaOrganizacao, colunasAuditoria, colunasTempo } from './comum'

export const custoRecorrente = pgTable(
  'custo_recorrente',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    categoriaId: uuid('categoria_id')
      .notNull()
      .references(() => categoria.id, { onDelete: 'restrict' }),
    descricao: text('descricao').notNull(),
    valorCentavos: bigint('valor_centavos', { mode: 'number' }).notNull(),
    diaVencimento: integer('dia_vencimento'),
    vigenciaInicio: date('vigencia_inicio').notNull(),
    /** null = ainda vigente. */
    vigenciaFim: date('vigencia_fim'),
    ativo: boolean('ativo').notNull().default(true),
    /**
     * Primeiro mês cobrado na fila de Contas a pagar.
     *
     * NÃO é a vigência. Um aluguel de 2025 cadastrado hoje vale na apuração desde
     * 2025, mas ninguém registrou aqueles pagamentos: cobrar pela vigência
     * abriria a fila com vinte meses "vencidos" que já foram pagos na vida real.
     */
    pagarDesde: date('pagar_desde')
      .notNull()
      .default(sql`date_trunc('month', now() at time zone 'America/Sao_Paulo')::date`),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('custo_recorrente_org_vigencia_idx').on(t.organizacaoId, t.vigenciaInicio),
    check(
      'custo_recorrente_dia_valido',
      sql`${t.diaVencimento} is null or (${t.diaVencimento} between 1 and 31)`,
    ),
    check(
      'custo_recorrente_vigencia_valida',
      sql`${t.vigenciaFim} is null or ${t.vigenciaFim} >= ${t.vigenciaInicio}`,
    ),
  ],
)

/**
 * Cada vez que dinheiro saiu do caixa para pagar uma conta.
 *
 * A conta é um custo de evento OU um mês (competência) de um custo fixo: um
 * conceito, uma tabela, uma fila. CHECK e chaves compostas em constraints.sql.
 *
 * `valor_pago_centavos`, `forma_pagamento` e `comprovante_nome` de `custo_evento`
 * viraram RESUMO deste livro, escrito por gatilho na mesma transação (também em
 * constraints.sql). As seis telas que somam pago continuam lendo a linha do
 * custo, e não existe caminho para os dois números discordarem.
 */
export const pagamento = pgTable(
  'pagamento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    custoEventoId: uuid('custo_evento_id'),
    custoRecorrenteId: uuid('custo_recorrente_id'),
    /** Primeiro dia do mês a que o pagamento do custo fixo se refere. */
    competencia: date('competencia'),
    /** Zero só em custo fixo com `quita`: o mês foi dispensado, nada saiu do caixa. */
    valorCentavos: bigint('valor_centavos', { mode: 'number' }).notNull(),
    dia: date('dia').notNull(),
    forma: text('forma'),
    comprovanteNome: text('comprovante_nome'),
    /** Este pagamento encerrou a conta. Aumentar o aluguel depois não reabre mês pago. */
    quita: boolean('quita').notNull().default(false),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('pagamento_custo_idx').on(t.organizacaoId, t.custoEventoId),
    index('pagamento_recorrente_idx').on(t.organizacaoId, t.custoRecorrenteId, t.competencia),
    index('pagamento_org_dia_idx').on(t.organizacaoId, t.dia),
  ],
)

export type CustoRecorrente = typeof custoRecorrente.$inferSelect
export type NovoCustoRecorrente = typeof custoRecorrente.$inferInsert
export type Pagamento = typeof pagamento.$inferSelect
