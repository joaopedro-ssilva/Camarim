-- ---------------------------------------------------------------------------
-- Registro de atividade: o banco anota toda mudança em dado de organização.
--
-- Roda depois de rls.sql (ver scripts/migrar.ts) e é idempotente.
--
-- Por que gatilho e não código no service:
--
--  1. Não dá para esquecer. A varredura é a MESMA convenção do RLS: toda tabela
--     com `organizacao_id` é auditada. Tabela nova nasce auditada.
--  2. Pega o que não passa por service: script, seed, cascata de exclusão
--     (excluir uma pessoa limpa o `pessoa_id` dos custos, e isso aparece).
--  3. É atômico. A anotação mora na mesma transação da mudança: ou as duas
--     ficam, ou nenhuma.
--
-- Quem fez vem de `app.usuario_id`, setado por `comOrg()` junto com a
-- organização e, como ela, local à transação. Sem ele (seed, script) o registro
-- fica sem autor e a tela diz "Sistema".
--
-- Só se acrescenta. As policies abaixo cobrem SELECT e INSERT e nada mais; sem
-- policy de UPDATE e DELETE, e com FORCE, nem o dono da tabela altera uma linha
-- pelo papel da aplicação. scripts/migrar.ts ainda revoga os privilégios.
-- ---------------------------------------------------------------------------

-- Ação fechada. text + CHECK, como em pessoa.tipos.
alter table public.registro_de_alteracao drop constraint if exists registro_de_alteracao_acao_valida;
alter table public.registro_de_alteracao add constraint registro_de_alteracao_acao_valida
  check (acao in ('criou', 'alterou', 'excluiu'));

-- RLS próprio. rls.sql pula esta tabela: a policy genérica dele vale para
-- todos os comandos, e aqui UPDATE e DELETE têm de ficar SEM policy.
alter table public.registro_de_alteracao enable row level security;
alter table public.registro_de_alteracao force row level security;
drop policy if exists registro_de_alteracao_isolamento on public.registro_de_alteracao;
drop policy if exists registro_de_alteracao_leitura on public.registro_de_alteracao;
drop policy if exists registro_de_alteracao_insercao on public.registro_de_alteracao;

create policy registro_de_alteracao_leitura on public.registro_de_alteracao
  for select
  using (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

create policy registro_de_alteracao_insercao on public.registro_de_alteracao
  for insert
  with check (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- A função do gatilho.
--
-- Colunas ignoradas: as de carimbo (quem e quando já estão no próprio registro)
-- e `ordem`, que muda em dezenas de linhas a cada arrastar e não diz nada sobre
-- dinheiro. Alteração que só mexeu nelas não vira registro.
-- ---------------------------------------------------------------------------
create or replace function public.registrar_alteracao()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $fn$
declare
  ignoradas constant text[] := array[
    'organizacao_id', 'criado_em', 'atualizado_em', 'criado_por', 'atualizado_por', 'ordem'
  ];
  completo jsonb;
  velha jsonb;
  nova jsonb;
  v_antes jsonb;
  v_depois jsonb;
  v_acao text;
  v_org uuid;
  v_usuario uuid;
  v_usuario_nome text;
  v_evento uuid;
  v_evento_nome text;
  v_rotulo text;
  chave text;
begin
  if tg_op = 'DELETE' then
    completo := to_jsonb(old);
  else
    completo := to_jsonb(new);
  end if;
  v_org := (completo->>'organizacao_id')::uuid;

  -- Excluir a ORGANIZAÇÃO apaga tudo em cascata, inclusive este registro. Anotar
  -- cada linha dessa cascata seria escrever o que vai ser apagado no mesmo
  -- instante — e a inserção falharia pela chave estrangeira.
  if not exists (select 1 from organization where id = v_org) then
    return null;
  end if;

  -- Fora do contexto desta organização só chega cascata vinda de tabela sem
  -- RLS — o caso real é EXCLUIR UM USUÁRIO, que leva junto as liberações de
  -- acesso dele. A policy de inserção recusaria a anotação e, com ela, a
  -- exclusão inteira. A aplicação não escreve dado de organização sem contexto
  -- (o RLS não deixa), então o que se deixa de anotar aqui é só essa cascata.
  if nullif(current_setting('app.organizacao_id', true), '')::uuid is distinct from v_org then
    return null;
  end if;

  if tg_op = 'INSERT' then
    v_acao := 'criou';
    v_depois := completo - ignoradas;
  elsif tg_op = 'DELETE' then
    v_acao := 'excluiu';
    v_antes := completo - ignoradas;
  else
    v_acao := 'alterou';
    velha := to_jsonb(old) - ignoradas;
    nova := completo - ignoradas;
    -- O resumo do livro de pagamentos: quem conta o que saiu do caixa é a linha
    -- de `pagamento`, e anotar os dois repetiria cada pagamento no histórico.
    if tg_table_name = 'custo_evento' then
      velha := velha - array['valor_pago_centavos', 'forma_pagamento', 'comprovante_nome'];
      nova := nova - array['valor_pago_centavos', 'forma_pagamento', 'comprovante_nome'];
    end if;
    v_antes := '{}'::jsonb;
    v_depois := '{}'::jsonb;
    for chave in select jsonb_object_keys(nova) loop
      if (nova -> chave) is distinct from (velha -> chave) then
        v_antes := v_antes || jsonb_build_object(chave, velha -> chave);
        v_depois := v_depois || jsonb_build_object(chave, nova -> chave);
      end if;
    end loop;
    if v_depois = '{}'::jsonb then
      return null;
    end if;
  end if;

  v_usuario := nullif(current_setting('app.usuario_id', true), '')::uuid;
  if v_usuario is not null then
    select name into v_usuario_nome from "user" where id = v_usuario;
  end if;

  -- A que evento a mudança pertence, para filtrar por evento na tela.
  if tg_table_name = 'evento' then
    v_evento := (completo->>'id')::uuid;
  elsif completo ? 'evento_id' then
    v_evento := (completo->>'evento_id')::uuid;
  elsif tg_table_name = 'post_planejado' then
    select evento_id into v_evento from campanha where id = (completo->>'campanha_id')::uuid;
  elsif tg_table_name = 'pagamento' then
    select evento_id into v_evento from custo_evento where id = (completo->>'custo_evento_id')::uuid;
  end if;
  if tg_table_name = 'evento' then
    v_evento_nome := completo->>'nome';
  elsif v_evento is not null then
    select nome into v_evento_nome from evento where id = v_evento;
  end if;

  -- Liberação de acesso fala de uma PESSOA: o rótulo é o nome dela.
  if tg_table_name in ('acesso_a_evento', 'membro_restrito') then
    select name into v_rotulo from "user" where id = (completo->>'usuario_id')::uuid;
  elsif tg_table_name = 'movimento_estoque' then
    -- O movimento não tem nome: quem o identifica no histórico é o item.
    select nome into v_rotulo from item_estoque where id = (completo->>'item_id')::uuid;
  elsif tg_table_name = 'pagamento' then
    -- Idem: quem o identifica é a conta. Na cascata de exclusão ela já se foi.
    select coalesce(
      (select descricao from custo_evento where id = (completo->>'custo_evento_id')::uuid),
      (select descricao from custo_recorrente where id = (completo->>'custo_recorrente_id')::uuid)
    ) into v_rotulo;
  else
    v_rotulo := coalesce(completo->>'nome', completo->>'descricao', completo->>'titulo');
  end if;

  insert into registro_de_alteracao (
    organizacao_id, usuario_id, usuario_nome, tabela, registro_id, acao, rotulo,
    evento_id, evento_nome, antes, depois
  ) values (
    v_org,
    v_usuario,
    v_usuario_nome,
    tg_table_name,
    case when completo ? 'id' then (completo->>'id')::uuid end,
    v_acao,
    v_rotulo,
    v_evento,
    v_evento_nome,
    v_antes,
    v_depois
  );
  return null;
end
$fn$;

-- ---------------------------------------------------------------------------
-- Liga o gatilho em toda tabela com `organizacao_id`, pela mesma convenção do
-- rls.sql. A própria tabela de registro fica de fora: auditar a auditoria
-- seria um laço.
-- ---------------------------------------------------------------------------
do $auditoria$
declare
  alvo record;
begin
  for alvo in
    select c.table_name as tabela
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'organizacao_id'
      and t.table_type = 'BASE TABLE'
      and c.table_name <> 'registro_de_alteracao'
    order by c.table_name
  loop
    execute format('drop trigger if exists auditar on public.%I', alvo.tabela);
    execute format(
      'create trigger auditar after insert or update or delete on public.%I '
        || 'for each row execute function public.registrar_alteracao()',
      alvo.tabela
    );
    raise notice 'auditoria ligada em %', alvo.tabela;
  end loop;
end
$auditoria$;

-- ---------------------------------------------------------------------------
-- Anonimização: dado pessoal de linha EXCLUÍDA não fica no registro.
--
-- O registro guarda a ficha inteira na criação e na exclusão. Sem isto, excluir
-- uma pessoa a pedido dela (LGPD, art. 18) deixava nome, telefone e Pix
-- intactos aqui, numa tabela que ninguém altera — a exclusão era de fachada.
--
-- O que fica: QUEM excluiu, QUANDO, e os campos que não identificam ninguém
-- (tipos, valor padrão). O que sai: os campos pessoais, trocados por
-- "(anonimizado)" em toda linha de registro daquela pessoa.
--
-- Venda externa: o comprador e a anotação da receita excluída, pelo mesmo motivo.
--
-- Como passa pela regra de "só se acrescenta": a função é SECURITY DEFINER (roda
-- como o dono da tabela) e a policy de UPDATE abaixo só vale com a marca
-- `app.anonimizando`, que só a função liga, local à transação. O papel da
-- aplicação continua sem o privilégio de UPDATE (scripts/migrar.ts) — a policy
-- sozinha não abre nada para ele.
--
-- O gatilho se chama `zz_anonimizar` para disparar DEPOIS de `auditar`: gatilhos
-- do mesmo momento disparam em ordem alfabética, e a linha "excluiu" que o
-- `auditar` acabou de escrever também precisa sair anonimizada.
-- ---------------------------------------------------------------------------
create or replace function public.anonimizar_campos(dado jsonb, chaves text[])
returns jsonb
language sql
immutable
set search_path = public, pg_temp
as $fn$
  select case
    when dado is null then null
    else coalesce(
      (
        select jsonb_object_agg(
          e.chave,
          case
            when e.chave = any (chaves) and e.valor <> 'null'::jsonb then '"(anonimizado)"'::jsonb
            else e.valor
          end
        )
        from jsonb_each(dado) as e(chave, valor)
      ),
      '{}'::jsonb
    )
  end
$fn$;

drop policy if exists registro_de_alteracao_anonimizacao on public.registro_de_alteracao;
create policy registro_de_alteracao_anonimizacao on public.registro_de_alteracao
  for update
  using (current_setting('app.anonimizando', true) = 'sim')
  with check (current_setting('app.anonimizando', true) = 'sim');

create or replace function public.anonimizar_excluido()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  chaves text[];
  novo_rotulo text;
begin
  -- Cascata da exclusão da organização: o registro vai junto, nada a fazer.
  if not exists (select 1 from organization where id = old.organizacao_id) then
    return null;
  end if;

  if tg_table_name = 'pessoa' then
    chaves := array['nome', 'telefone', 'email', 'instagram', 'chave_pix', 'observacoes'];
    novo_rotulo := 'Pessoa excluída';
  elsif tg_table_name = 'receita_evento' then
    chaves := array['comprador', 'observacoes'];
  else
    return null;
  end if;

  perform set_config('app.anonimizando', 'sim', true);
  update registro_de_alteracao r
  set antes = anonimizar_campos(r.antes, chaves),
      depois = anonimizar_campos(r.depois, chaves),
      rotulo = coalesce(novo_rotulo, r.rotulo)
  where r.organizacao_id = old.organizacao_id
    and r.tabela = tg_table_name
    and r.registro_id = old.id;
  perform set_config('app.anonimizando', '', true);
  return null;
end
$fn$;

drop trigger if exists zz_anonimizar on public.pessoa;
create trigger zz_anonimizar after delete on public.pessoa
  for each row execute function public.anonimizar_excluido();

-- Pessoa com custo vinculado não é apagada: o service ANONIMIZA a linha
-- (`dadosAnonimizados()`, pessoas/domain/pessoa.ts) para o custo antigo continuar
-- tendo a quem apontar. É um UPDATE, e o histórico dela precisa sair igual. O
-- estado anonimizado se reconhece pelo nome fixo com a linha inativa; se o nome
-- mudar lá, muda aqui — o teste de integração usa a função do domínio e quebra.
drop trigger if exists zz_anonimizar_remocao on public.pessoa;
create trigger zz_anonimizar_remocao after update on public.pessoa
  for each row
  when (new.nome = 'pessoa removida' and not new.ativo and old.nome is distinct from new.nome)
  execute function public.anonimizar_excluido();

drop trigger if exists zz_anonimizar on public.receita_evento;
create trigger zz_anonimizar after delete on public.receita_evento
  for each row execute function public.anonimizar_excluido();

-- O que já tinha sido excluído antes deste gatilho existir. Idempotente: a
-- segunda passada não acha mais nada. Roda como o dono, na migração.
select set_config('app.anonimizando', 'sim', false);

update public.registro_de_alteracao r
set antes = public.anonimizar_campos(r.antes,
      array['nome', 'telefone', 'email', 'instagram', 'chave_pix', 'observacoes']),
    depois = public.anonimizar_campos(r.depois,
      array['nome', 'telefone', 'email', 'instagram', 'chave_pix', 'observacoes']),
    rotulo = 'Pessoa excluída'
where r.tabela = 'pessoa'
  and r.rotulo is distinct from 'Pessoa excluída'
  and not exists (
    select 1 from public.pessoa p
    where p.id = r.registro_id and not (p.nome = 'pessoa removida' and not p.ativo)
  );

update public.registro_de_alteracao r
set antes = public.anonimizar_campos(r.antes, array['comprador', 'observacoes']),
    depois = public.anonimizar_campos(r.depois, array['comprador', 'observacoes'])
where r.tabela = 'receita_evento'
  and not exists (select 1 from public.receita_evento x where x.id = r.registro_id)
  and (
    public.anonimizar_campos(r.antes, array['comprador', 'observacoes']) is distinct from r.antes
    or public.anonimizar_campos(r.depois, array['comprador', 'observacoes']) is distinct from r.depois
  );

select set_config('app.anonimizando', '', false);
