-- ---------------------------------------------------------------------------
-- Regras que o Drizzle não expressa bem no schema TypeScript.
-- Idempotente: roda junto com rls.sql a cada `npm run db:migrate`.
-- ---------------------------------------------------------------------------

-- pessoa.tipos é text[] e não array de enum (ver comentário em schema/comum.ts).
-- O CHECK garante no banco o mesmo conjunto que o Zod garante na entrada.
alter table public.pessoa drop constraint if exists pessoa_tipos_validos;
alter table public.pessoa add constraint pessoa_tipos_validos
  check (tipos <@ array['dj', 'equipe', 'promoter', 'fornecedor', 'outro']::text[]);

-- Público não é negativo. Erro de digitação aqui contamina ticket médio e
-- ponto de equilíbrio de uma vez.
alter table public.evento drop constraint if exists evento_publico_nao_negativo;
alter table public.evento add constraint evento_publico_nao_negativo
  check (
    (publico_pagante is null or publico_pagante >= 0)
    and (publico_cortesia is null or publico_cortesia >= 0)
    and (capacidade is null or capacidade >= 0)
  );

-- Percentual de custo entre 0% e 100%, em pontos-base (migration 0016). O
-- imposto por evento saiu na 0017, e o CHECK dele com a coluna.
alter table public.custo_evento drop constraint if exists custo_evento_percentual_valido;
alter table public.custo_evento add constraint custo_evento_percentual_valido
  check (percentual_bps >= 0 and percentual_bps <= 10000);

-- Custo pago precisa de data de pagamento, e pendente não pode ter uma.
-- É o que mantém a tela de contas a pagar coerente com o relatório.
alter table public.custo_evento drop constraint if exists custo_evento_pagamento_coerente;
alter table public.custo_evento add constraint custo_evento_pagamento_coerente
  check (
    (status_pagamento = 'pago' and data_pagamento is not null)
    or (status_pagamento = 'pendente' and data_pagamento is null)
  );

-- Índice parcial: a tela de contas a pagar só olha pendências, e ela é
-- consultada em todo carregamento do dashboard.
create index if not exists custo_evento_em_aberto_idx
  on public.custo_evento (organizacao_id, data_vencimento)
  where status_pagamento = 'pendente';

-- Busca de evento por nome dentro da organização, sem tabela grande demais
-- para justificar índice de texto completo no MVP.
create index if not exists evento_org_nome_idx
  on public.evento (organizacao_id, lower(nome));

-- ---------------------------------------------------------------------------
-- Design system (migration 0008)
-- ---------------------------------------------------------------------------

-- Tipo e taxa do canal. text + CHECK pelo mesmo motivo de pessoa.tipos.
alter table public.canal_post drop constraint if exists canal_post_tipo_valido;
alter table public.canal_post add constraint canal_post_tipo_valido
  check (tipo in ('venda', 'divulgacao'));

alter table public.canal_post drop constraint if exists canal_post_taxa_valida;
alter table public.canal_post add constraint canal_post_taxa_valida
  check (taxa_bps >= 0 and taxa_bps <= 10000);

-- Uso da categoria de custo.
alter table public.categoria drop constraint if exists categoria_uso_valido;
alter table public.categoria add constraint categoria_uso_valido
  check (uso in ('evento', 'fixo', 'ambos'));

-- Forma de pagamento, e valor pago nunca negativo.
alter table public.custo_evento drop constraint if exists custo_evento_forma_valida;
alter table public.custo_evento add constraint custo_evento_forma_valida
  check (
    forma_pagamento is null
    or forma_pagamento in ('pix', 'transferencia', 'dinheiro', 'cartao', 'boleto')
  );

alter table public.custo_evento drop constraint if exists custo_evento_pago_nao_negativo;
alter table public.custo_evento add constraint custo_evento_pago_nao_negativo
  check (valor_pago_centavos is null or valor_pago_centavos >= 0);

-- As chaves compostas do fim deste arquivo ("Toda referência entre tabelas de
-- dados...") saem AQUI, antes de o bloco de acesso_a_evento refazer o UNIQUE do
-- evento, de que elas dependem. Sem isto, o segundo `db:migrate` falha.
alter table public.custo_evento drop constraint if exists custo_evento_evento_da_organizacao;
alter table public.custo_evento drop constraint if exists custo_evento_categoria_da_organizacao;
alter table public.custo_evento drop constraint if exists custo_evento_pessoa_da_organizacao;
alter table public.receita_evento drop constraint if exists receita_evento_evento_da_organizacao;
alter table public.receita_evento drop constraint if exists receita_evento_categoria_da_organizacao;
alter table public.receita_evento drop constraint if exists receita_evento_canal_da_organizacao;
alter table public.evento drop constraint if exists evento_local_da_organizacao;
alter table public.campanha drop constraint if exists campanha_evento_da_organizacao;
alter table public.post_planejado drop constraint if exists post_planejado_campanha_da_organizacao;
alter table public.post_planejado drop constraint if exists post_planejado_canal_da_organizacao;
alter table public.custo_recorrente drop constraint if exists custo_recorrente_categoria_da_organizacao;
alter table public.movimento_estoque drop constraint if exists movimento_estoque_item_da_organizacao;
alter table public.movimento_estoque drop constraint if exists movimento_estoque_evento_da_organizacao;


-- Liberação de acesso aponta para evento DA MESMA organização. A chave
-- estrangeira gerada pelo Drizzle só garante que o evento existe; esta, composta
-- com organizacao_id, garante de quem ele é. Sem ela, uma linha de acesso da
-- organização A poderia citar um evento da B — o RLS ainda barraria a leitura,
-- mas a linha não deveria nem existir.
alter table public.acesso_a_evento drop constraint if exists acesso_a_evento_evento_da_organizacao;
alter table public.evento drop constraint if exists evento_id_organizacao_unico;
alter table public.evento add constraint evento_id_organizacao_unico unique (id, organizacao_id);
alter table public.acesso_a_evento add constraint acesso_a_evento_evento_da_organizacao
  foreign key (evento_id, organizacao_id) references public.evento (id, organizacao_id)
  on delete cascade;

-- ---------------------------------------------------------------------------
-- Toda referência entre tabelas de dados aponta para a MESMA organização.
--
-- As chaves estrangeiras do Drizzle garantem que a linha citada existe; não
-- garantem de quem ela é. E o RLS não pega: valida o organizacao_id da linha
-- gravada, não o da citada, e a checagem de chave estrangeira ignora RLS. Antes
-- disto, um custo da organização A podia apontar para a pessoa da B — e a B
-- ficava sem conseguir excluir a própria pessoa (revisão de 2026-11-19,
-- docs/REVISAO-DE-FLUXOS-E-LGPD.md, seção 2.1).
--
-- O desenho é o mesmo de acesso_a_evento acima: um UNIQUE (id, organizacao_id)
-- na tabela citada, e uma chave composta (coluna, organizacao_id) na que cita,
-- AO LADO da simples. `on delete set null (coluna)` (Postgres 15+) limpa só a
-- referência; sem a lista, tentaria anular o organizacao_id também.
--
-- O service continua conferindo antes (pessoa, local, categoria, canal), para a
-- tela receber "essa pessoa não existe mais" em vez de erro de banco. Isto é a
-- segunda camada, para o caminho que não passa pelo service.
-- ---------------------------------------------------------------------------

alter table public.pessoa drop constraint if exists pessoa_id_organizacao_unico;
alter table public.pessoa add constraint pessoa_id_organizacao_unico unique (id, organizacao_id);
alter table public.categoria drop constraint if exists categoria_id_organizacao_unico;
alter table public.categoria add constraint categoria_id_organizacao_unico unique (id, organizacao_id);
alter table public.local drop constraint if exists local_id_organizacao_unico;
alter table public.local add constraint local_id_organizacao_unico unique (id, organizacao_id);
alter table public.canal_post drop constraint if exists canal_post_id_organizacao_unico;
alter table public.canal_post add constraint canal_post_id_organizacao_unico unique (id, organizacao_id);
alter table public.campanha drop constraint if exists campanha_id_organizacao_unico;
alter table public.campanha add constraint campanha_id_organizacao_unico unique (id, organizacao_id);
-- evento_id_organizacao_unico já existe (acesso_a_evento, acima).

alter table public.custo_evento add constraint custo_evento_evento_da_organizacao
  foreign key (evento_id, organizacao_id) references public.evento (id, organizacao_id)
  on delete cascade;
alter table public.custo_evento add constraint custo_evento_categoria_da_organizacao
  foreign key (categoria_id, organizacao_id) references public.categoria (id, organizacao_id);
alter table public.custo_evento add constraint custo_evento_pessoa_da_organizacao
  foreign key (pessoa_id, organizacao_id) references public.pessoa (id, organizacao_id)
  on delete set null (pessoa_id);

alter table public.receita_evento add constraint receita_evento_evento_da_organizacao
  foreign key (evento_id, organizacao_id) references public.evento (id, organizacao_id)
  on delete cascade;
alter table public.receita_evento add constraint receita_evento_categoria_da_organizacao
  foreign key (categoria_id, organizacao_id) references public.categoria (id, organizacao_id);
alter table public.receita_evento add constraint receita_evento_canal_da_organizacao
  foreign key (canal_id, organizacao_id) references public.canal_post (id, organizacao_id)
  on delete set null (canal_id);

alter table public.evento add constraint evento_local_da_organizacao
  foreign key (local_id, organizacao_id) references public.local (id, organizacao_id);

alter table public.campanha add constraint campanha_evento_da_organizacao
  foreign key (evento_id, organizacao_id) references public.evento (id, organizacao_id)
  on delete cascade;

alter table public.post_planejado add constraint post_planejado_campanha_da_organizacao
  foreign key (campanha_id, organizacao_id) references public.campanha (id, organizacao_id)
  on delete cascade;
alter table public.post_planejado add constraint post_planejado_canal_da_organizacao
  foreign key (canal_id, organizacao_id) references public.canal_post (id, organizacao_id);

alter table public.custo_recorrente add constraint custo_recorrente_categoria_da_organizacao
  foreign key (categoria_id, organizacao_id) references public.categoria (id, organizacao_id);

-- ---------------------------------------------------------------------------
-- Estoque (migration 0018, docs/ESTOQUE.md). Listas fechadas em text + CHECK.
-- ---------------------------------------------------------------------------
alter table public.item_estoque drop constraint if exists item_estoque_grupo_valido;
alter table public.item_estoque add constraint item_estoque_grupo_valido
  check (grupo in ('bebida', 'descartavel', 'outro'));

alter table public.item_estoque drop constraint if exists item_estoque_unidade_valida;
alter table public.item_estoque add constraint item_estoque_unidade_valida
  check (unidade in ('garrafa', 'lata', 'fardo', 'caixa', 'pacote', 'unidade'));

alter table public.item_estoque drop constraint if exists item_estoque_numeros_validos;
alter table public.item_estoque add constraint item_estoque_numeros_validos
  check (
    (custo_referencia_centavos is null or custo_referencia_centavos >= 0)
    and (estoque_minimo is null or estoque_minimo >= 0)
  );

alter table public.item_estoque drop constraint if exists item_estoque_id_organizacao_unico;
alter table public.item_estoque add constraint item_estoque_id_organizacao_unico
  unique (id, organizacao_id);

-- O sinal é parte do tipo: entrada soma, saída subtrai, contagem vai para os dois
-- lados. É o que impede uma "compra" de tirar garrafa do saldo por bug de tela.
alter table public.movimento_estoque drop constraint if exists movimento_estoque_tipo_e_sinal;
alter table public.movimento_estoque add constraint movimento_estoque_tipo_e_sinal
  check (
    (tipo in ('compra', 'sobra') and quantidade > 0)
    or (tipo in ('uso', 'perda') and quantidade < 0)
    or (tipo = 'ajuste' and quantidade <> 0)
  );

-- Festa só em `uso` e `sobra`. Sem exigir o contrário: se um dia o evento for
-- excluído, o `set null` abaixo guarda o movimento, e o saldo não muda.
alter table public.movimento_estoque drop constraint if exists movimento_estoque_evento_so_na_folha;
alter table public.movimento_estoque add constraint movimento_estoque_evento_so_na_folha
  check (evento_id is null or tipo in ('uso', 'sobra'));

-- A folha da festa tem UMA linha por item e tipo: salvar de novo corrige a linha
-- em vez de somar outra por cima.
create unique index if not exists movimento_estoque_folha_unica
  on public.movimento_estoque (organizacao_id, evento_id, item_id, tipo)
  where evento_id is not null;

alter table public.movimento_estoque add constraint movimento_estoque_item_da_organizacao
  foreign key (item_id, organizacao_id) references public.item_estoque (id, organizacao_id)
  deferrable initially deferred;
alter table public.movimento_estoque add constraint movimento_estoque_evento_da_organizacao
  foreign key (evento_id, organizacao_id) references public.evento (id, organizacao_id)
  on delete set null (evento_id);
