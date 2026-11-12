-- ---------------------------------------------------------------------------
-- Row Level Security: segunda camada de isolamento entre organizações.
--
-- Roda depois de toda migration (ver scripts/migrar.ts) e é idempotente.
--
-- A varredura é por convenção, não por lista: toda tabela com a coluna
-- `organizacao_id` ganha policy automaticamente. Assim, criar tabela nova sem
-- proteção exige errar a convenção do schema, não esquecer de editar um arquivo.
--
-- Dois detalhes que fazem a diferença entre isto funcionar e ser teatro:
--
--  1. FORCE ROW LEVEL SECURITY. Sem isso, o dono da tabela ignora as policies —
--     e, tanto no docker local quanto no Neon, a aplicação normalmente conecta
--     com o papel que criou as tabelas. Com FORCE, nem o dono escapa.
--
--  2. nullif(..., '')::uuid. `current_setting(..., true)` devolve NULL quando a
--     variável nunca foi setada e string vazia em alguns caminhos. Sem o nullif,
--     o cast de '' levanta erro; com ele, a comparação vira NULL e a policy
--     nega. Falha fechada: sem contexto de organização, nenhuma linha aparece.
--
-- As tabelas do Better Auth (user, session, account, verification, organization,
-- member, invitation) ficam de fora de propósito: são lidas no login, antes de
-- existir organização ativa. O acesso a elas passa só pelo Better Auth.
-- ---------------------------------------------------------------------------

do $rls$
declare
  alvo record;
  nome_policy text;
begin
  for alvo in
    select c.table_name as tabela
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public'
      and c.column_name = 'organizacao_id'
      and t.table_type = 'BASE TABLE'
      -- O registro de atividade tem policies próprias, só de leitura e inserção
      -- (auditoria.sql). A genérica daqui deixaria a aplicação apagar o rastro.
      and c.table_name <> 'registro_de_alteracao'
    order by c.table_name
  loop
    nome_policy := alvo.tabela || '_isolamento';

    execute format('alter table public.%I enable row level security', alvo.tabela);
    execute format('alter table public.%I force row level security', alvo.tabela);
    execute format('drop policy if exists %I on public.%I', nome_policy, alvo.tabela);
    execute format(
      $policy$
        create policy %I on public.%I
          using (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
          with check (organizacao_id = nullif(current_setting('app.organizacao_id', true), '')::uuid)
      $policy$,
      nome_policy,
      alvo.tabela
    );

    raise notice 'RLS aplicado em %', alvo.tabela;
  end loop;
end
$rls$;
