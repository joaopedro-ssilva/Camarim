/**
 * Evento e suas linhas de custo e receita.
 *
 * Ponto central: um evento nunca é uma data. É `data_inicio` e `data_fim`, e o
 * fim atravessa a meia-noite na maioria dos casos reais. Toda agregação por mês
 * usa `data_inicio`.
 */
import { sql } from 'drizzle-orm'
import {
  bigint,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import { canalPost, categoria, local, pessoa } from './cadastros'
import {
  colunaOrganizacao,
  colunasAuditoria,
  colunasTempo,
  statusEventoEnum,
  statusPagamentoEnum,
  tipoValorEnum,
} from './comum'

export const evento = pgTable(
  'evento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    nome: text('nome').notNull(),
    /*
     * O local virou CADASTRO (ver cadastros.ts), então aqui é uma referência.
     *
     * A coluna de texto foi embora na migration 0006, que primeiro criou um
     * registro de local para cada nome distinto e só depois derrubou o texto.
     * Manter as duas seria duas fontes de verdade para a mesma pergunta.
     *
     * onDelete restrict: apagar um local com evento apontando para ele deixaria
     * o histórico sem lugar. O service desativa em vez de apagar, exatamente
     * como já faz com categoria e pessoa.
     */
    localId: uuid('local_id').references(() => local.id, { onDelete: 'restrict' }),
    /**
     * Cor de identidade, como slug da paleta fechada de `lib/cores.ts`.
     *
     * null = deriva do nome (ver `corDoEvento`), então todo evento tem
     * identidade visual desde que nasce, sem ninguém precisar escolher nada.
     * Guardamos o SLUG e não o hex: a paleta pode ser reafinada num lugar só, e
     * cada slug resolve para uma variável CSS que já tem versão clara e escura.
     */
    cor: text('cor'),
    dataInicio: timestamp('data_inicio', { withTimezone: true }).notNull(),
    dataFim: timestamp('data_fim', { withTimezone: true }).notNull(),
    capacidade: integer('capacidade'),
    status: statusEventoEnum('status').notNull().default('planejado'),
    /*
     * `percentual_imposto` saiu na migration 0016: nada a lia desde 2026-11-12
     * (sem imposto no sistema), e quando o imposto voltar volta POR RECEITA.
     */
    /** Preenchidos depois do evento. null = ainda não apurado. */
    publicoPagante: integer('publico_pagante'),
    publicoCortesia: integer('publico_cortesia'),
    observacoes: text('observacoes'),
    /**
     * Foto do cartaz (design system, tela Eventos): URL pública da imagem já
     * recomprimida no armazenamento (lib/armazenamento.ts). null = a arte gerada
     * pela cor do evento. Duplicar o evento NÃO copia a foto: cada edição tem a
     * sua arte, e duas linhas apontando para o mesmo arquivo apagariam uma a do
     * outro ao trocar.
     */
    capaUrl: text('capa_url'),
    /** Soft delete. Evento arquivado sai de toda agregação. */
    arquivadoEm: timestamp('arquivado_em', { withTimezone: true }),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('evento_org_data_idx').on(t.organizacaoId, t.dataInicio.desc()),
    index('evento_org_status_idx').on(t.organizacaoId, t.status),
    check('evento_intervalo_valido', sql`${t.dataFim} > ${t.dataInicio}`),
  ],
)

export const custoEvento = pgTable(
  'custo_evento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    eventoId: uuid('evento_id')
      .notNull()
      .references(() => evento.id, { onDelete: 'cascade' }),
    categoriaId: uuid('categoria_id')
      .notNull()
      .references(() => categoria.id, { onDelete: 'restrict' }),
    /** Opcional: nem todo custo tem uma pessoa por trás. */
    pessoaId: uuid('pessoa_id').references(() => pessoa.id, { onDelete: 'set null' }),
    descricao: text('descricao').notNull(),
    tipoValor: tipoValorEnum('tipo_valor').notNull().default('fixo'),
    /** Usado quando tipo_valor = 'fixo'. */
    valorOrcadoCentavos: bigint('valor_orcado_centavos', { mode: 'number' })
      .notNull()
      .default(0),
    /**
     * Usado quando tipo_valor = 'percentual'. Incide sobre a receita bruta. Em
     * PONTOS-BASE inteiros (10% = 1000), como o código já trabalhava — antes da
     * migration 0016 era `percentual numeric(5,2)` e convertia na fronteira.
     * Nome novo de propósito: no registro de atividade, `percentual` antigo
     * (10.00) e bps novo (1000) seriam números indistinguíveis.
     */
    percentualBps: integer('percentual_bps').notNull().default(0),
    /** null = ainda não realizado, que é diferente de realizado igual a zero. */
    valorRealizadoCentavos: bigint('valor_realizado_centavos', { mode: 'number' }),
    statusPagamento: statusPagamentoEnum('status_pagamento').notNull().default('pendente'),
    dataVencimento: date('data_vencimento'),
    dataPagamento: date('data_pagamento'),
    /**
     * Registro de pagamento (design: Contas a pagar → "Registrar pagamento").
     *
     * `valor_pago_centavos` é o que JÁ SAIU do caixa enquanto a conta ainda está
     * pendente — o pagamento parcial. "Pagou só uma parte? O restante continua
     * em aberto nesta mesma conta." Quando o pago alcança o devido, a conta
     * vira `pago` e esta coluna guarda o total. null = nada pago ainda.
     */
    valorPagoCentavos: bigint('valor_pago_centavos', { mode: 'number' }),
    /** 'pix' | 'transferencia' | 'dinheiro' | 'cartao' | 'boleto'. CHECK em constraints.sql. */
    formaPagamento: text('forma_pagamento'),
    /**
     * Comprovante (PDF ou foto) — PRÉ-ESTRUTURA. Upload de arquivo está fora do
     * MVP (seção 2 da especificação); o design pediu o campo, então a coluna
     * existe e a tela registra o NOME do arquivo escolhido. A coluna da URL saiu
     * na migration 0016, sempre nula; se o upload voltar, volta com ela.
     */
    comprovanteNome: text('comprovante_nome'),
    ordem: integer('ordem').notNull().default(0),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('custo_evento_evento_idx').on(t.organizacaoId, t.eventoId, t.ordem),
    index('custo_evento_pendente_idx').on(t.organizacaoId, t.statusPagamento, t.dataVencimento),
    index('custo_evento_categoria_idx').on(t.categoriaId),
    // Chave estrangeira com `set null` sem índice varre a tabela a cada exclusão do pai.
    index('custo_evento_pessoa_idx').on(t.pessoaId),
  ],
)

export const receitaEvento = pgTable(
  'receita_evento',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizacaoId: colunaOrganizacao(),
    eventoId: uuid('evento_id')
      .notNull()
      .references(() => evento.id, { onDelete: 'cascade' }),
    categoriaId: uuid('categoria_id')
      .notNull()
      .references(() => categoria.id, { onDelete: 'restrict' }),
    descricao: text('descricao').notNull(),
    /*
     * Quem comprou, e a anotação livre da venda.
     *
     * ## Por que VENDA EXTERNA não ganhou tabela própria
     *
     * O pedido era registrar venda feita por fora do sistema de ingresso — pix,
     * direct, WhatsApp — como camarote e pacote de aniversário, com espaço para
     * anotar contexto ("levou combo adiantado", "lista do camarote: Ana, Léo,
     * +2").
     *
     * Uma venda externa **é uma receita**. Se virasse tabela separada, teria de
     * ser somada à receita do evento em seis lugares (cartões do evento,
     * comparativo, Início, exportação CSV, ponto de equilíbrio e apuração
     * mensal), e esquecer um significa dinheiro que não aparece — ou, pior, que
     * aparece duas vezes. Como duas colunas em `receita_evento`, tudo isso já
     * funciona sem uma linha de cálculo nova.
     *
     * `descricao` é o QUE foi vendido e continua curta, porque é ela que aparece
     * na grade densa. `observacoes` é texto longo e só aparece na aba de vendas:
     * é onde cabe a lista de nomes, que era justamente o que não cabia numa
     * descrição de uma linha.
     */
    comprador: text('comprador'),
    observacoes: text('observacoes'),
    /**
     * Por qual canal de venda entrou (ingresso online, lista de promoter...).
     * set null: apagar o canal não pode apagar dinheiro que já entrou.
     */
    canalId: uuid('canal_id').references(() => canalPost.id, { onDelete: 'set null' }),
    /** Só o que é bilheteria entra no ticket médio. */
    valorPrevistoCentavos: bigint('valor_previsto_centavos', { mode: 'number' })
      .notNull()
      .default(0),
    valorRealizadoCentavos: bigint('valor_realizado_centavos', { mode: 'number' }),
    /**
     * Quando o dinheiro deve cair, e quando caiu de verdade.
     *
     * Vender não é receber: a plataforma de ingresso repassa em D+30, e o valor
     * da festa (`valor_realizado_centavos`) já está certo no resultado enquanto o
     * caixa ainda não viu um real. Sem data = entrou na hora, como sempre foi.
     */
    recebeEm: date('recebe_em'),
    recebidoEm: date('recebido_em'),
    ordem: integer('ordem').notNull().default(0),
    ...colunasTempo(),
    ...colunasAuditoria(),
  },
  (t) => [
    index('receita_evento_evento_idx').on(t.organizacaoId, t.eventoId, t.ordem),
    index('receita_evento_categoria_idx').on(t.categoriaId),
    index('receita_evento_canal_idx').on(t.canalId),
  ],
)

export type Evento = typeof evento.$inferSelect
export type NovoEvento = typeof evento.$inferInsert
export type CustoEvento = typeof custoEvento.$inferSelect
export type NovoCustoEvento = typeof custoEvento.$inferInsert
export type ReceitaEvento = typeof receitaEvento.$inferSelect
export type NovaReceitaEvento = typeof receitaEvento.$inferInsert
