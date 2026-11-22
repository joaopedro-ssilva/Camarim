/**
 * Tabelas do Better Auth (plugin `organization`).
 *
 * NÃO editar a forma destas tabelas: os nomes de campo são o contrato do
 * adapter. Para guardar dado nosso sobre a organização use `perfil_organizacao`.
 *
 * Os IDs são `uuid` porque `lib/auth.ts` configura
 * `advanced.database.generateId: 'uuid'`. Isso é configuração, não alteração de
 * schema, e é o que permite `organizacao_id uuid` em todas as tabelas de dados,
 * como manda a seção 6 da especificação.
 *
 * As duas colunas de LGPD em `user` (versão e data de aceite dos termos) são
 * declaradas em `lib/auth.ts` como `user.additionalFields`.
 */
import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const user = pgTable(
  'user',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    // LGPD: registro de aceite, com data e versão.
    termosVersao: text('termos_versao'),
    termosAceitosEm: timestamp('termos_aceitos_em', { withTimezone: true }),
  },
  (t) => [uniqueIndex('user_email_idx').on(t.email)],
)

export const session = pgTable(
  'session',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // Vem do plugin organization: é a origem de `organizacaoId` em lib/tenant.ts.
    activeOrganizationId: uuid('active_organization_id'),
  },
  (t) => [uniqueIndex('session_token_idx').on(t.token), index('session_user_idx').on(t.userId)],
)

export const account = pgTable(
  'account',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('account_user_idx').on(t.userId)],
)

export const verification = pgTable(
  'verification',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
)

export const organization = pgTable(
  'organization',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug'),
    logo: text('logo'),
    metadata: text('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('organization_slug_idx').on(t.slug)],
)

export const member = pgTable(
  'member',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // 'owner' | 'admin' | 'member' — nomes do plugin. Tradução só na exibição.
    role: text('role').notNull().default('member'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('member_org_user_idx').on(t.organizationId, t.userId),
    index('member_user_idx').on(t.userId),
  ],
)

export const invitation = pgTable(
  'invitation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organization.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    role: text('role'),
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    inviterId: uuid('inviter_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [
    index('invitation_org_idx').on(t.organizationId),
    index('invitation_email_idx').on(t.email),
    // Um convite PENDENTE por e-mail e organização. O Better Auth já recusa o
    // segundo, mas por leitura antes de gravar: dois cliques no mesmo segundo
    // passavam os dois. Índice não muda a forma da tabela (o aviso acima).
    uniqueIndex('invitation_pendente_unico')
      .on(t.organizationId, t.email)
      .where(sql`status = 'pending'`),
  ],
)

/**
 * Contador de rate limit do Better Auth.
 *
 * Existe como tabela, e não em memória, porque na Vercel cada instância tem a
 * sua memória: rate limit em memória vira teatro assim que há duas instâncias.
 */
export const rateLimit = pgTable(
  'rate_limit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    key: text('key').notNull(),
    count: integer('count').notNull().default(0),
    lastRequest: bigint('last_request', { mode: 'number' }).notNull().default(0),
  },
  (t) => [uniqueIndex('rate_limit_key_idx').on(t.key)],
)

export type Usuario = typeof user.$inferSelect
export type Organizacao = typeof organization.$inferSelect
export type Membro = typeof member.$inferSelect
export type Convite = typeof invitation.$inferSelect
