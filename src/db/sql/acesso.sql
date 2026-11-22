-- ---------------------------------------------------------------------------
-- Acesso por evento: o dono limita um membro a eventos escolhidos, como editor
-- ou como leitor (src/db/schema/acesso.ts).
--
-- Roda depois de rls.sql e antes de auditoria.sql (scripts/migrar.ts). É
-- idempotente: derruba e recria tudo o que cria.
--
-- O desenho, em quatro frases:
--
--  1. As policies daqui são RESTRICTIVE. O Postgres junta policies permissivas
--     com OU e restritivas com E: a de isolamento do rls.sql continua sendo a
--     porta da organização, e estas só podem FECHAR mais. Nenhum erro aqui abre
--     dado de outra produtora.
--  2. Quem não está restrito passa por todas elas — é o sistema de sempre. Quem
--     está, enxerga só os eventos liberados e escreve só onde é editor.
--  3. Falha fechada para tabela nova: a varredura no fim põe "membro restrito
--     não toca" em TODA tabela com `organizacao_id` que não esteja numa lista
--     abaixo. Esquecer de classificar uma tabela esconde dado, não vaza.
--  4. Sem autor (`app.usuario_id` vazio: seed, script, a leitura do perfil em
--     getContextoOrg) ninguém está restrito. É o mesmo "Sistema" do registro de
--     atividade, e só existe no servidor.
--
-- Papel da ORGANIZAÇÃO (dono, gestor, visualizador) continua com o service
-- (lib/papeis.ts). O banco cuida só do recorte por evento.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Funções. `security definer`: rodam como dono das tabelas, então leem
-- `acesso_a_evento`, `membro_restrito` e `member` sem passar pelas policies —
-- é o que impede uma policy de chamar a si mesma em laço. Nunca devolvem
-- linha de tabela, só um booleano ou um papel.
-- ---------------------------------------------------------------------------

create or replace function public.usuario_restrito()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.membro_restrito r
    where r.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
      and r.usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
  )
  -- O dono nunca é restrito, nem com uma linha esquecida na tabela: ele é quem
  -- libera, e trancá-lo para fora deixaria a produtora sem ninguém que destrave.
  and not exists (
    select 1
    from public.member m
    where m.organization_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
      and m.user_id = nullif(current_setting('app.usuario_id', true), '')::uuid
      and m.role = 'owner'
  )
$fn$;

-- 'editor', 'leitor' ou null (não vê). Sem restrição devolve 'editor': o banco
-- não recorta nada, e quem decide se o VISUALIZADOR da organização edita é o
-- service, como sempre foi.
create or replace function public.papel_no_evento(p_evento uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select case
    when not public.usuario_restrito() then 'editor'
    else (
      select a.papel
      from public.acesso_a_evento a
      where a.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
        and a.usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
        and a.evento_id = p_evento
    )
  end
$fn$;

-- post_planejado não tem evento_id: chega ao evento pela campanha.
create or replace function public.papel_na_campanha(p_campanha uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select case
    when not public.usuario_restrito() then 'editor'
    else (select public.papel_no_evento(c.evento_id) from public.campanha c where c.id = p_campanha)
  end
$fn$;

-- pagamento chega ao evento pelo custo. Pagamento de custo FIXO não tem custo de
-- evento, dá papel nulo e fica fora do alcance do restrito, como o próprio Mensal.
create or replace function public.papel_no_custo(p_custo uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select case
    when not public.usuario_restrito() then 'editor'
    else (select public.papel_no_evento(c.evento_id) from public.custo_evento c where c.id = p_custo)
  end
$fn$;

-- Quem pode mexer em quem vê o quê: só o dono (ou o sistema, sem autor).
create or replace function public.pode_gerir_acessos()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select nullif(current_setting('app.usuario_id', true), '') is null
    or exists (
      select 1
      from public.member m
      where m.organization_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
        and m.user_id = nullif(current_setting('app.usuario_id', true), '')::uuid
        and m.role = 'owner'
    )
$fn$;

-- O saldo de cada item, somado do livro inteiro (docs/ESTOQUE.md). `security
-- definer` porque o membro restrito só enxerga os movimentos dos SEUS eventos, e
-- a soma das linhas visíveis daria um saldo errado na folha de sobras. Devolve só
-- o total por item, e só da organização desta transação: nenhuma linha do livro.
create or replace function public.saldos_de_estoque()
returns table (item_id uuid, saldo bigint, ultimo_dia date)
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select m.item_id, sum(m.quantidade)::bigint, max(m.dia)
  from public.movimento_estoque m
  where m.organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid
  group by m.item_id
$fn$;

-- O EXECUTE fica com todo mundo, de propósito: a policy roda a função com o
-- papel de quem consulta, e todas só respondem sobre a própria transação
-- (quem sou eu, nesta organização). Não há o que vazar chamando-as à mão.

-- ---------------------------------------------------------------------------
-- As policies.
-- ---------------------------------------------------------------------------
do $acesso$
declare
  alvo record;
  antiga record;
  -- Tabelas do EVENTO, e a expressão que dá o papel da linha.
  do_evento constant jsonb := jsonb_build_object(
    'evento', 'public.papel_no_evento(id)',
    'custo_evento', 'public.papel_no_evento(evento_id)',
    'receita_evento', 'public.papel_no_evento(evento_id)',
    'campanha', 'public.papel_no_evento(evento_id)',
    'post_planejado', 'public.papel_na_campanha(campanha_id)',
    -- Movimento sem festa (compra, perda, contagem) dá papel nulo: o restrito
    -- não vê nem grava. Na folha do evento dele, vale o papel naquele evento.
    'movimento_estoque', 'public.papel_no_evento(evento_id)',
    'pagamento', 'public.papel_no_custo(custo_evento_id)'
  );
  -- Cadastros e perfil: o membro restrito LÊ (escolhe a categoria do custo, vê
  -- o nome do local) e não escreve.
  so_leitura constant text[] := array[
    'categoria', 'pessoa', 'local', 'canal_post', 'perfil_organizacao', 'item_estoque'
  ];
  -- Fora da varredura: têm regra própria logo abaixo.
  proprias constant text[] := array['acesso_a_evento', 'membro_restrito', 'registro_de_alteracao'];
  gerir constant text := '(select public.pode_gerir_acessos())';
  tabela_de_acesso text;
  livre constant text := '(select not public.usuario_restrito())';
  papel text;
begin
  -- Recomeça do zero: só as policies desta camada, pelo sufixo.
  for antiga in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and policyname like '%\_acesso\_%'
  loop
    execute format('drop policy %I on public.%I', antiga.policyname, antiga.tablename);
  end loop;

  for alvo in
    select c.table_name as tabela
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'organizacao_id'
      and t.table_type = 'BASE TABLE'
    order by c.table_name
  loop
    if do_evento ? alvo.tabela then
      papel := do_evento ->> alvo.tabela;

      execute format(
        'create policy %I on public.%I as restrictive for select using (%s or %s is not null)',
        alvo.tabela || '_acesso_leitura', alvo.tabela, livre, papel
      );
      if alvo.tabela = 'evento' then
        -- Criar e excluir evento é ato da produtora, não de quem foi chamado
        -- para cuidar de um: membro restrito não faz nenhum dos dois.
        execute format(
          'create policy %I on public.%I as restrictive for insert with check (%s)',
          'evento_acesso_insercao', 'evento', livre
        );
        execute format(
          'create policy %I on public.%I as restrictive for delete using (%s)',
          'evento_acesso_exclusao', 'evento', livre
        );
      else
        execute format(
          'create policy %I on public.%I as restrictive for insert with check (%s or %s = %L)',
          alvo.tabela || '_acesso_insercao', alvo.tabela, livre, papel, 'editor'
        );
        execute format(
          'create policy %I on public.%I as restrictive for delete using (%s or %s = %L)',
          alvo.tabela || '_acesso_exclusao', alvo.tabela, livre, papel, 'editor'
        );
      end if;
      -- O WITH CHECK do update também barra mover um custo para um evento onde
      -- a pessoa não é editora.
      execute format(
        'create policy %I on public.%I as restrictive for update using (%s or %s = %L) with check (%s or %s = %L)',
        alvo.tabela || '_acesso_alteracao', alvo.tabela, livre, papel, 'editor', livre, papel, 'editor'
      );

    elsif alvo.tabela = any (so_leitura) then
      execute format(
        'create policy %I on public.%I as restrictive for insert with check (%s)',
        alvo.tabela || '_acesso_insercao', alvo.tabela, livre
      );
      execute format(
        'create policy %I on public.%I as restrictive for update using (%s) with check (%s)',
        alvo.tabela || '_acesso_alteracao', alvo.tabela, livre, livre
      );
      execute format(
        'create policy %I on public.%I as restrictive for delete using (%s)',
        alvo.tabela || '_acesso_exclusao', alvo.tabela, livre
      );

    elsif not (alvo.tabela = any (proprias)) then
      -- Todo o resto — hoje os custos fixos do Mensal, amanhã qualquer tabela
      -- nova — fica fora do alcance do membro restrito, leitura inclusive.
      execute format(
        'create policy %I on public.%I as restrictive for all using (%s) with check (%s)',
        alvo.tabela || '_acesso_bloqueio', alvo.tabela, livre, livre
      );
    end if;
  end loop;

  -- acesso_a_evento: o restrito vê só as PRÓPRIAS liberações (para a tela saber
  -- onde ele edita). membro_restrito: todos da organização leem — quem está
  -- restrito não é segredo dentro da equipe.
  create policy acesso_a_evento_acesso_leitura on public.acesso_a_evento
    as restrictive for select
    using (
      (select not public.usuario_restrito())
      or usuario_id = nullif(current_setting('app.usuario_id', true), '')::uuid
    );

  -- Nas duas, só o dono concede, troca ou tira. Ninguém se destrava sozinho, e
  -- o gestor também não: decidir quem vê o quê é de quem responde pela conta.
  foreach tabela_de_acesso in array array['acesso_a_evento', 'membro_restrito'] loop
    execute format(
      'create policy %I on public.%I as restrictive for insert with check (%s)',
      tabela_de_acesso || '_acesso_insercao', tabela_de_acesso, gerir
    );
    execute format(
      'create policy %I on public.%I as restrictive for update using (%s) with check (%s)',
      tabela_de_acesso || '_acesso_alteracao', tabela_de_acesso, gerir, gerir
    );
    execute format(
      'create policy %I on public.%I as restrictive for delete using (%s)',
      tabela_de_acesso || '_acesso_exclusao', tabela_de_acesso, gerir
    );
  end loop;

  -- O registro de atividade mostra o que a equipe INTEIRA fez: restrito não lê.
  -- A inserção (o gatilho, em nome de quem agiu) continua livre.
  create policy registro_de_alteracao_acesso_leitura on public.registro_de_alteracao
    as restrictive for select
    using ((select not public.usuario_restrito()));
end
$acesso$;
