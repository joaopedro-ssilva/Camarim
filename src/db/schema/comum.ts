/**
 * Peças compartilhadas do schema: enums do domínio e as colunas que toda
 * tabela de dados carrega.
 *
 * Convenções da seção 6 da especificação, aplicadas sem exceção:
 *  - tabela em português, snake_case, singular
 *  - id uuid, default gen_random_uuid()
 *  - organizacao_id, criado_em, atualizado_em em toda tabela de dados
 *  - criado_por, atualizado_por em toda tabela editável
 *  - dinheiro em bigint de centavos, sufixo _centavos obrigatório
 */
import { pgEnum, timestamp, uuid } from 'drizzle-orm/pg-core'
import { organization, user } from './auth'

export const naturezaCategoriaEnum = pgEnum('natureza_categoria', ['custo', 'receita'])

/**
 * Ciclo de vida de uma festa, do rascunho ao caixa fechado (design system,
 * "Status do evento"). `rascunho` = criado, sem data firmada.
 */
export const statusEventoEnum = pgEnum('status_evento', [
  'rascunho',
  'planejado',
  'confirmado',
  'realizado',
  'cancelado',
])

export const tipoValorEnum = pgEnum('tipo_valor', ['fixo', 'percentual'])

export const statusPagamentoEnum = pgEnum('status_pagamento', ['pendente', 'pago'])

export const statusPostEnum = pgEnum('status_post', ['planejado', 'publicado', 'cancelado'])

/**
 * Tipos de pessoa. Guardados como text[] e validados no Zod e por CHECK no
 * banco (ver src/db/sql/constraints.sql). Array de enum nativo do Postgres foi
 * evitado de propósito: o suporte a alteração de enum dentro de array é
 * desconfortável em migration, e o ganho aqui é nenhum.
 *
 * O mesmo vale para canal_post.tipo, categoria.uso e custo_evento.forma_pagamento
 * (migration 0008): text + CHECK, com a lista fechada no contrato do módulo.
 */
export const TIPOS_PESSOA = ['dj', 'equipe', 'promoter', 'fornecedor', 'outro'] as const
export type TipoPessoa = (typeof TIPOS_PESSOA)[number]

/** organizacao_id: a coluna que sustenta o isolamento inteiro do produto. */
export function colunaOrganizacao() {
  return uuid('organizacao_id')
    .notNull()
    .references(() => organization.id, { onDelete: 'cascade' })
}

/**
 * Funções e não constantes: um column builder do Drizzle é objeto com estado,
 * e reaproveitar a mesma instância em duas tabelas produz bug silencioso.
 */
export function colunasTempo() {
  return {
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  }
}

/**
 * Auditoria. `set null` e não `cascade`: apagar o usuário não pode apagar o
 * custo do evento — o histórico financeiro sobrevive à saída de quem digitou.
 */
export function colunasAuditoria() {
  return {
    criadoPor: uuid('criado_por').references(() => user.id, { onDelete: 'set null' }),
    atualizadoPor: uuid('atualizado_por').references(() => user.id, { onDelete: 'set null' }),
  }
}
