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
  pgTable,
  text,
  timestamp,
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

/**
 * Extensão 1-para-1 de `organization`, para não tocar no schema do Better Auth.
 *
 * Guarda também os AJUSTES DE TELA. Eles existem porque os perfis de produtor
 * não pedem recursos diferentes: pedem QUANTIDADES diferentes da mesma tela.
 * Quem faz uma festa por mês recebia seis abas, oito colunas e três valores por
 * linha — o sistema inteiro de quem faz trinta.
 *
 * Três decisões sobre eles, e as três importam:
 *
 *  1. **Lista FIXA, não sistema de chaves de funcionalidade.** São oito telas e
 *     cerca de dez chaves possíveis: testar as combinações de um mecanismo
 *     genérico custa mais do que ele resolve. Coluna por ajuste, lida num lugar
 *     só (`lib/tenant.ts`), e o typecheck cobra quem esquecer uma.
 *  2. **Escondem, NUNCA apagam.** Desligar não toca em linha nenhuma de dado.
 *     Quem desligar Divulgação e religar em seis meses encontra os posts que
 *     escreveu. Apagar dado por configuração é a dívida que a especificação
 *     manda evitar.
 *  3. **Todo default é `true`.** Organização que já existe não muda de
 *     comportamento ao migrar, e quem pular o questionário inicial recebe o
 *     sistema de hoje, inteiro.
 *
 * `usarOrcamento` é o único que não esconde tela: ele decide se a linha de
 * custo tem dois valores ou três. Ver modules/organizacao/schema.ts.
 */
export const perfilOrganizacao = pgTable('perfil_organizacao', {
  organizacaoId: uuid('organizacao_id')
    .primaryKey()
    .references(() => organization.id, { onDelete: 'cascade' }),
  nomeFantasia: text('nome_fantasia'),
  /**
   * Logo da produtora no armazenamento de arquivos (lib/armazenamento.ts): a URL
   * pública da imagem já recomprimida. null = o quadrado com as iniciais.
   */
  logoUrl: text('logo_url'),
  timezone: text('timezone').notNull().default('America/Sao_Paulo'),

  /**
   * Previsto E valor final na linha de custo. Desligado, é um valor só.
   * Nasce desligado: ver AJUSTES_PADRAO em lib/ajustes.ts.
   */
  usarOrcamento: boolean('usar_orcamento').notNull().default(false),
  mostrarContasAPagar: boolean('mostrar_contas_a_pagar').notNull().default(true),
  mostrarDivulgacao: boolean('mostrar_divulgacao').notNull().default(true),
  mostrarVendasExternas: boolean('mostrar_vendas_externas').notNull().default(true),
  mostrarPontoDeEquilibrio: boolean('mostrar_ponto_de_equilibrio').notNull().default(true),
  mostrarComparativo: boolean('mostrar_comparativo').notNull().default(true),
  mostrarMensal: boolean('mostrar_mensal').notNull().default(true),
  mostrarEstoque: boolean('mostrar_estoque').notNull().default(true),
  /** A coluna Pessoa na grade de custos. Vazia em bebida, estrutura e taxas. */
  mostrarPessoaNoCusto: boolean('mostrar_pessoa_no_custo').notNull().default(true),

  /**
   * Quando as perguntas iniciais foram respondidas. null = ainda não foram, e
   * a organização vê o convite para responder. Data e não booleano: quem
   * responde PULANDO também fica com data, e assim o convite não volta.
   */
  onboardingEm: timestamp('onboarding_em', { withTimezone: true }),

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
     * Taxa ou comissão sobre o que o canal vende, em PONTOS-BASE (8% = 800).
     * Era `percentual_taxa numeric(5,2)` até a migration 0016. Informativa: não
     * entra no resultado do evento (DESAFIOS.md 1.37).
     */
    taxaBps: integer('taxa_bps').notNull().default(0),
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
