/**
 * Custos que não pertencem a um evento: aluguel, contador, software.
 * Entram na apuração mensal, nunca no resultado de um evento — a especificação
 * exclui rateio de custo entre eventos do MVP, de propósito.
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

export type CustoRecorrente = typeof custoRecorrente.$inferSelect
export type NovoCustoRecorrente = typeof custoRecorrente.$inferInsert
