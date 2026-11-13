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

-- Imposto e percentual de custo vivem entre 0 e 100.
alter table public.evento drop constraint if exists evento_imposto_valido;
alter table public.evento add constraint evento_imposto_valido
  check (percentual_imposto >= 0 and percentual_imposto <= 100);

alter table public.custo_evento drop constraint if exists custo_evento_percentual_valido;
alter table public.custo_evento add constraint custo_evento_percentual_valido
  check (percentual >= 0 and percentual <= 100);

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
  check (percentual_taxa >= 0 and percentual_taxa <= 100);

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
