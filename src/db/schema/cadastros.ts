/**
 * Cadastros globais da organização: pessoa, categoria e canal de post.
 *
 * São o que faz o produto valer a assinatura: cadastrados uma vez, reusados em
 * todo evento. Nenhum deles é apagado de verdade quando está em uso — a coluna
 * `ativo` tira da lista de seleção sem quebrar o histórico. A exceção é a
 * exclusão por LGPD, tratada em `modules/pessoas/service`.
 */
import {
  boolean,
  index,
  integer,
  numeric,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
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
    /**
     * Onde a categoria de custo aparece: 'evento', 'fixo' (custo mensal) ou
     * 'ambos'. Validado por CHECK em constraints.sql. Sem efeito em receita.
     */
    uso: text('uso').notNull().default('evento'),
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

/**
 * Local: onde a festa acontece.
 *
 * ## Por que virou cadastro, sendo que era campo livre
 *
 * `evento.local` era texto solto, e o formulario dizia "Campo livre; nao vira
 * cadastro". Na pratica a mesma casa se repete em dezenas de eventos, e digitar
 * de novo contraria o valor central do produto (nao digitar duas vezes). Pior:
 * "Galpao 7", "Galpao 07" e "galpao 7" viravam tres lugares diferentes para
 * qualquer agrupamento futuro.
 *
 * Com cadastro, o endereco vem junto — que e o que o produtor precisa mandar
 * para DJ, fornecedor e publico — e a capacidade preenche a do evento sozinha.
 *
 * ## Capacidade aqui e capacidade no evento
 *
 * Sao campos diferentes de proposito. O local tem a lotacao FISICA; o evento
 * pode operar abaixo dela (metade da casa, area VIP fechada). A do local so
 * sugere a do evento quando esta vazia, e nunca sobrescreve.
 */
export const local = pgTable(
  'local',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    endereco: text('endereco'),
    /** Lotacao fisica do lugar. Sugere a do evento, nunca a substitui. */
    capacidade: integer('capacidade'),
    observacoes: text('observacoes'),
    ordem: integer('ordem').notNull().default(0),
    ativo: boolean('ativo').notNull().default(true),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [uniqueIndex('local_org_nome_idx').on(t.organizacaoId, t.nome)],
)

/**
 * Canal: de onde vem o pagante (venda) ou onde a festa é divulgada.
 *
 * A tabela nasceu como "canal de post" do cronograma (fase 9) e o nome ficou,
 * porque renomear tabela é migration sem ganho. O design system ampliou o
 * papel: canal de VENDA (ingresso online, bilheteria na porta, lista de
 * promoter) cobra uma taxa sobre o que vende e recebe as receitas pela coluna
 * `receita_evento.canal_id`; canal de DIVULGAÇÃO (Instagram) segue servindo ao
 * cronograma e não recebe pagante.
 */
export const canalPost = pgTable(
  'canal_post',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    /** 'venda' | 'divulgacao'. CHECK em constraints.sql. */
    tipo: text('tipo').notNull().default('divulgacao'),
    /**
     * Taxa ou comissão sobre o que o canal vende. numeric(5,2): '8.00' é 8%.
     * Estrutura pronta; ainda não entra no resultado do evento (ver
     * DESAFIOS.md 1.37).
     */
    percentualTaxa: numeric('percentual_taxa', { precision: 5, scale: 2 }).notNull().default('0'),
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
export type Local = typeof local.$inferSelect
export type NovoLocal = typeof local.$inferInsert
export type CanalPost = typeof canalPost.$inferSelect
export type NovoCanalPost = typeof canalPost.$inferInsert
