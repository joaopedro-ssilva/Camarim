/**
 * Acesso por evento: o dono escolhe quais eventos um membro enxerga, e se ele
 * edita ou só vê cada um.
 *
 * Duas tabelas, e não uma, porque são duas perguntas diferentes:
 *  - `membro_restrito`: ESTA pessoa está limitada a eventos escolhidos? Sem a
 *    linha, ela vê a produtora inteira, como sempre foi. É o interruptor.
 *  - `acesso_a_evento`: QUAIS eventos, e com que papel. Desligar a restrição não
 *    apaga as escolhas — religar devolve o que estava (a mesma regra dos ajustes
 *    de tela: esconder, nunca apagar).
 *
 * Quem aplica a regra é o banco (src/db/sql/acesso.sql), não a tela. A tela só
 * evita oferecer o que o banco vai recusar.
 */
import { sql } from 'drizzle-orm'
import { check, index, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { user } from './auth'
import { colunaOrganizacao, colunasAuditoria, colunasTempo } from './comum'
import { evento } from './evento'

export const membroRestrito = pgTable(
  'membro_restrito',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [uniqueIndex('membro_restrito_org_usuario_idx').on(t.organizacaoId, t.usuarioId)],
)

export const acessoAEvento = pgTable(
  'acesso_a_evento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    eventoId: uuid('evento_id')
      .notNull()
      .references(() => evento.id, { onDelete: 'cascade' }),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    /** 'editor' | 'leitor'. text + CHECK, como em pessoa.tipos. */
    papel: text('papel').notNull(),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    uniqueIndex('acesso_a_evento_evento_usuario_idx').on(t.eventoId, t.usuarioId),
    // A pergunta que a policy faz a cada linha: "este usuário, neste evento".
    index('acesso_a_evento_org_usuario_idx').on(t.organizacaoId, t.usuarioId, t.eventoId),
    check('acesso_a_evento_papel_valido', sql`${t.papel} in ('editor', 'leitor')`),
  ],
)

export type AcessoAEvento = typeof acessoAEvento.$inferSelect
