/**
 * Registro de atividade da organização: quem mudou o quê, e quando.
 *
 * Quem escreve aqui é o BANCO, não a aplicação: o gatilho `auditar`
 * (src/db/sql/auditoria.sql) dispara em toda tabela com `organizacao_id`. Tela
 * nova, rota nova ou script novo entram auditados sem ninguém lembrar de nada.
 * A única escrita da aplicação é a da equipe (`lib/registro-de-equipe.ts`),
 * porque membro e convite são tabelas do Better Auth, fora do escopo.
 *
 * Só se ACRESCENTA. O papel da aplicação não tem UPDATE, DELETE nem TRUNCATE
 * nesta tabela (scripts/migrar.ts) e o RLS não tem policy para eles. Nem um bug
 * nem uma conta de Dono comprometida apagam o rastro do que fizeram.
 *
 * Três colunas sem chave estrangeira, de propósito:
 *  - `usuario_id`: o registro sobrevive à exclusão de quem fez. `set null`
 *    apagaria justamente a informação que a auditoria existe para guardar.
 *    `usuario_nome` é o nome NA HORA, pelo mesmo motivo.
 *  - `registro_id` e `evento_id`: apontam para linhas que podem já ter sido
 *    excluídas. A exclusão também é auditada; o nome fica em `rotulo` e
 *    `evento_nome`.
 */
import { sql } from 'drizzle-orm'
import { bigint, index, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import { colunaOrganizacao } from './comum'

export const registroDeAlteracao = pgTable(
  'registro_de_alteracao',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    usuarioId: uuid('usuario_id'),
    usuarioNome: text('usuario_nome'),
    /** Nome da tabela no banco (`custo_evento`), ou `member` / `invitation`. */
    tabela: text('tabela').notNull(),
    registroId: uuid('registro_id'),
    /** `criou`, `alterou` ou `excluiu` (CHECK em constraints.sql). */
    acao: text('acao').notNull(),
    /** Nome ou descrição da linha no momento da mudança. */
    rotulo: text('rotulo'),
    eventoId: uuid('evento_id'),
    eventoNome: text('evento_nome'),
    /** Na alteração, só os campos que mudaram. Na criação e exclusão, a linha. */
    antes: jsonb('antes'),
    depois: jsonb('depois'),
    /**
     * Agrupa o que aconteceu junto: duplicar um evento grava dezenas de linhas
     * na mesma transação, e a tela mostra isso como UMA ação.
     */
    transacao: bigint('transacao', { mode: 'number' })
      .notNull()
      .default(sql`txid_current()`),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('registro_de_alteracao_org_em_idx').on(t.organizacaoId, t.criadoEm, t.id),
    index('registro_de_alteracao_org_evento_idx').on(t.organizacaoId, t.eventoId),
    index('registro_de_alteracao_org_usuario_idx').on(t.organizacaoId, t.usuarioId),
  ],
)

/**
 * Registro de acesso: cada entrada no sistema, com IP e data/hora.
 *
 * Existe por obrigação legal: o Marco Civil da Internet (Lei 12.965/2014, art.
 * 15) manda o provedor de aplicação com fins econômicos guardar os registros de
 * acesso por SEIS MESES. A sessão do Better Auth também tem IP, mas some quando a
 * pessoa sai — não serve de registro.
 *
 * É da PESSOA, não da organização: não tem `organizacao_id`, fica fora do RLS
 * (como as tabelas do Better Auth) e nenhuma tela lê. Sai daqui só por ordem
 * judicial (art. 15, § 3º).
 *
 * Sem chave estrangeira para `user`, e com o e-mail da hora, de propósito: o
 * prazo de seis meses vale também para quem excluiu a conta. Quem grava e quem
 * apaga aos seis meses é `lib/registro-de-acesso.ts`, no gancho de sessão.
 */
export const registroDeAcesso = pgTable(
  'registro_de_acesso',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id').notNull(),
    email: text('email').notNull(),
    ip: text('ip'),
    navegador: text('navegador'),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('registro_de_acesso_em_idx').on(t.criadoEm),
    index('registro_de_acesso_usuario_idx').on(t.usuarioId, t.criadoEm),
  ],
)
