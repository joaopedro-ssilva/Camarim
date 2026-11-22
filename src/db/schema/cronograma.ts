/**
 * Cronograma de divulgação: calendário de planejamento, sem integração com
 * rede social nenhuma. Não publica nada e não vai publicar no MVP.
 */
import { sql } from 'drizzle-orm'
import { check, date, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { canalPost } from './cadastros'
import { colunaOrganizacao, colunasAuditoria, colunasTempo, statusPostEnum } from './comum'
import { evento } from './evento'

export const campanha = pgTable(
  'campanha',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    /** Campanha sempre pertence a um evento. Não existe campanha solta. */
    eventoId: uuid('evento_id')
      .notNull()
      .references(() => evento.id, { onDelete: 'cascade' }),
    nome: text('nome'),
    dataInicio: date('data_inicio').notNull(),
    dataFim: date('data_fim').notNull(),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('campanha_org_evento_idx').on(t.organizacaoId, t.eventoId),
    check('campanha_intervalo_valido', sql`${t.dataFim} >= ${t.dataInicio}`),
  ],
)

export const postPlanejado = pgTable(
  'post_planejado',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    campanhaId: uuid('campanha_id')
      .notNull()
      .references(() => campanha.id, { onDelete: 'cascade' }),
    canalId: uuid('canal_id')
      .notNull()
      .references(() => canalPost.id, { onDelete: 'restrict' }),
    dataHora: timestamp('data_hora', { withTimezone: true }).notNull(),
    titulo: text('titulo'),
    observacao: text('observacao'),
    status: statusPostEnum('status').notNull().default('planejado'),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('post_planejado_org_campanha_idx').on(t.organizacaoId, t.campanhaId, t.dataHora),
    // Excluir canal anula `canal_id`: sem índice, varre a tabela inteira.
    index('post_planejado_canal_idx').on(t.canalId),
  ],
)

export type Campanha = typeof campanha.$inferSelect
export type NovaCampanha = typeof campanha.$inferInsert
export type PostPlanejado = typeof postPlanejado.$inferSelect
export type NovoPostPlanejado = typeof postPlanejado.$inferInsert
