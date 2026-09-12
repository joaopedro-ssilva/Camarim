/**
 * Cadastros globais da organização: pessoa, categoria e canal de post.
 *
 * São o que faz o produto valer a assinatura: cadastrados uma vez, reusados em
 * todo evento. Nenhum deles é apagado de verdade quando está em uso — a coluna
 * `ativo` tira da lista de seleção sem quebrar o histórico. A exceção é a
 * exclusão por LGPD, tratada em `modules/pessoas/service`.
 */
import { boolean, index, integer, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import { bigint } from 'drizzle-orm/pg-core'
import {
  colunaOrganizacao,
  colunasAuditoria,
  colunasTempo,
  naturezaCategoriaEnum,
} from './comum'
import { organization } from './auth'

/** Extensão 1-para-1 de `organization`, para não tocar no schema do Better Auth. */
export const perfilOrganizacao = pgTable('perfil_organizacao', {
  organizacaoId: uuid('organizacao_id')
    .primaryKey()
    .references(() => organization.id, { onDelete: 'cascade' }),
  nomeFantasia: text('nome_fantasia'),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),
  ...colunasTempo(),
})

/**
 * Uma tabela para DJ, equipe, promoter e fornecedor. `tipos` é array porque na
 * vida real o mesmo sujeito é DJ num evento e fornecedor de som no outro.
 */
export const pessoa = pgTable(
  'pessoa',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    tipos: text('tipos').array().notNull().default([]),
    telefone: text('telefone'),
    email: text('email'),
    instagram: text('instagram'),
    /** Sugerido ao vincular a pessoa numa linha de custo. */
    valorPadraoCentavos: bigint('valor_padrao_centavos', { mode: 'number' }),
    chavePix: text('chave_pix'),
    observacoes: text('observacoes'),
    ativo: boolean('ativo').notNull().default(true),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [index('pessoa_org_nome_idx').on(t.organizacaoId, t.nome)],
)

export const categoria = pgTable(
  'categoria',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    natureza: naturezaCategoriaEnum('natureza').notNull(),
    /** Slug da paleta de `lib/cores.ts`. null = deriva do nome. */
    cor: text('cor'),
    /*
     * Esta categoria de receita é BILHETERIA?
     *
     * A marca vivia em cada linha de `receita_evento`, o que obrigava a marcar
     * um checkbox em toda receita lançada — e o dono do produto perguntou, com
     * razão, por que ele tinha que dizer isso de novo a cada vez.
     *
     * É propriedade da CATEGORIA, não do lançamento: "Bilheteria" é sempre
     * bilheteria, "Bar" nunca é. Marcando uma vez no cadastro, toda receita
     * daquela categoria já entra certa na conta e a grade perde uma coluna.
     *
     * O que ela decide, e por isso não pode simplesmente deixar de existir:
     *  - ticket médio = bilheteria / pagantes. Dividir bar e patrocínio por
     *    pagantes não significa nada.
     *  - ponto de equilíbrio, que separa receita que ESCALA com o público
     *    (ingresso) da que é fixa (patrocínio, cota de bar).
     *
     * Sem efeito em categoria de custo.
     */
    ehBilheteria: boolean('eh_bilheteria').notNull().default(false),
    ordem: integer('ordem').notNull().default(0),
    ativo: boolean('ativo').notNull().default(true),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    uniqueIndex('categoria_org_nome_natureza_idx').on(t.organizacaoId, t.nome, t.natureza),
    index('categoria_org_natureza_idx').on(t.organizacaoId, t.natureza, t.ordem),
  ],
)

export const canalPost = pgTable(
  'canal_post',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    /*
     * O contato do canal: o @ do perfil ou o número que atende.
     *
     * São duas colunas, e não um campo genérico "identificador", pelos mesmos
     * nomes que `pessoa` já usa. Isso paga três coisas de graça: os formatadores
     * de `pessoas/domain` (`urlDoInstagram`, `formatarTelefone`) servem aqui sem
     * adaptação, o @ vira link clicável para o perfil e o número vira `tel:`.
     * Um campo só, misturando "@casa" e "11999990000", não daria nem link nem
     * máscara — e ninguém sabe qual dos dois está lá sem olhar.
     *
     * As duas são opcionais e normalmente só uma é preenchida: canal de
     * Instagram tem @, canal de WhatsApp tem número.
     */
    instagram: text('instagram'),
    telefone: text('telefone'),
    ordem: integer('ordem').notNull().default(0),
    ativo: boolean('ativo').notNull().default(true),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [uniqueIndex('canal_post_org_nome_idx').on(t.organizacaoId, t.nome)],
)

export type PerfilOrganizacao = typeof perfilOrganizacao.$inferSelect
export type Pessoa = typeof pessoa.$inferSelect
export type NovaPessoa = typeof pessoa.$inferInsert
export type Categoria = typeof categoria.$inferSelect
export type NovaCategoria = typeof categoria.$inferInsert
export type CanalPost = typeof canalPost.$inferSelect
export type NovoCanalPost = typeof canalPost.$inferInsert
