/**
 * Estoque: o que a produtora guarda entre uma festa e outra (docs/ESTOQUE.md).
 *
 * Guarda QUANTIDADE, não dinheiro. Passar o valor da garrafa da festa A para a B
 * seria rateio de custo entre eventos, fora do escopo da especificação, e nenhuma
 * soma de resultado lê estas tabelas.
 *
 * Duas tabelas: o cadastro (`item_estoque`) e o livro (`movimento_estoque`). O
 * SALDO não é coluna: é a soma do livro, pela função `saldos_de_estoque()`
 * (db/sql/acesso.sql). Um campo "saldo" seria um segundo número para discordar
 * do primeiro.
 *
 * CHECKs, chaves compostas e o índice único da folha da festa moram em
 * db/sql/constraints.sql; a classificação para o membro restrito, em acesso.sql.
 */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import { colunaOrganizacao, colunasAuditoria, colunasTempo } from './comum'
import { evento } from './evento'

export const itemEstoque = pgTable(
  'item_estoque',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    /** 'bebida' | 'descartavel' | 'outro'. CHECK em constraints.sql. */
    grupo: text('grupo').notNull().default('bebida'),
    /** 'garrafa' | 'lata' | 'fardo' | 'caixa' | 'pacote' | 'unidade'. */
    unidade: text('unidade').notNull().default('unidade'),
    /** Preço da última compra. Só alimenta o "valor parado", informativo. */
    custoReferenciaCentavos: bigint('custo_referencia_centavos', { mode: 'number' }),
    /** Abaixo disto, o Início avisa. null = este item não tem mínimo. */
    estoqueMinimo: integer('estoque_minimo'),
    ativo: boolean('ativo').notNull().default(true),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [uniqueIndex('item_estoque_org_nome_idx').on(t.organizacaoId, sql`lower(${t.nome})`)],
)

export const movimentoEstoque = pgTable(
  'movimento_estoque',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    /*
     * A chave estrangeira mora em constraints.sql, composta e ADIADA para o fim da
     * transação. Com `restrict` aqui, excluir a organização podia falhar: a
     * cascata apaga as duas tabelas, e o item podia ir antes dos movimentos.
     */
    itemId: uuid('item_id').notNull(),
    /** 'compra' | 'sobra' | 'uso' | 'perda' | 'ajuste'. CHECK em constraints.sql. */
    tipo: text('tipo').notNull(),
    /** COM SINAL: entrada positiva, saída negativa. O saldo é a soma disto. */
    quantidade: integer('quantidade').notNull(),
    /** Só `uso` e `sobra` têm festa: são as linhas da folha do evento. */
    eventoId: uuid('evento_id').references(() => evento.id, { onDelete: 'set null' }),
    /** Dia civil no fuso da organização. */
    dia: date('dia').notNull(),
    observacao: text('observacao'),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('movimento_estoque_org_item_idx').on(t.organizacaoId, t.itemId, t.dia),
    index('movimento_estoque_org_evento_idx').on(t.organizacaoId, t.eventoId),
  ],
)

export type ItemEstoque = typeof itemEstoque.$inferSelect
export type MovimentoEstoque = typeof movimentoEstoque.$inferSelect
