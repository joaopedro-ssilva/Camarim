/**
 * Derruba e recria o schema `public` inteiro. Perde TODOS os dados.
 *
 * `npm run db:reset`
 *
 * Só roda contra banco local. Para rodar contra qualquer outro host é preciso
 * `CONFIRMAR_RESET=sim` explícito — e mesmo assim, num banco de produção a
 * resposta certa é branching do Neon, não isto.
 *
 * ## Por que abre a própria conexão, e não usa o pool da aplicação
 *
 * Este script estava quebrado e ninguém tinha notado: ele importava o `pool` de
 * `src/db/index`, que conecta com `DATABASE_URL` — o papel de APLICAÇÃO, que
 * por desenho não é dono das tabelas nem do schema (seção 5 do CLAUDE.md).
 * Derrubar o schema com ele falha com `must be owner of schema public`.
 *
 * O bug ficou latente desde que os dois papéis foram separados, porque só
 * aparece quando alguém de fato reseta. `db:migrate` já fazia a coisa certa —
 * DDL vai por `DATABASE_URL_ADMIN`. Aqui agora também.
 *
 * O fallback para `DATABASE_URL` existe para quem roda com um papel só (banco
 * de teste descartável); se esse papel não for dono, o Postgres recusa, e a
 * mensagem de erro é justamente a informação que falta.
 */
import './env'
import { bancoEhLocal } from './env'
import { Pool } from 'pg'

const forcado = process.env.CONFIRMAR_RESET === 'sim'

if (!bancoEhLocal() && !forcado) {
  console.error(
    'Recusado: DATABASE_URL não aponta para localhost.\n' +
      'Se é mesmo o que você quer, rode com CONFIRMAR_RESET=sim.',
  )
  process.exit(1)
}

const urlAdmin = process.env.DATABASE_URL_ADMIN ?? process.env.DATABASE_URL
if (!urlAdmin) {
  console.error('Recusado: nem DATABASE_URL_ADMIN nem DATABASE_URL estão definidas.')
  process.exit(1)
}

const pool = new Pool({ connectionString: urlAdmin })

try {
  console.log('→ derrubando schema public (como dono das tabelas)')
  await pool.query('drop schema public cascade')
  await pool.query('create schema public')
  await pool.query('create extension if not exists "pgcrypto"')

  /*
   * O diário de migrations do Drizzle NÃO fica em `public`.
   *
   * Ele vive no schema `drizzle`, então `drop schema public cascade` o deixava
   * intacto. Resultado: o `db:migrate` seguinte lia o diário, concluía que
   * todas as migrations já estavam aplicadas, pulava a criação das tabelas e só
   * quebrava mais adiante em `constraints.sql` com "relation public.pessoa does
   * not exist" — um erro que aponta para o lugar errado e esconde a causa.
   *
   * Derrubar o diário junto é o que torna o reset um reset de verdade.
   */
  console.log('→ derrubando o diário de migrations (schema drizzle)')
  await pool.query('drop schema if exists drizzle cascade')
  console.log('✓ schema limpo. Rode `npm run db:migrate` e `npm run db:seed`.')
} catch (erro) {
  console.error('✗ falha no reset:', erro)
  process.exitCode = 1
} finally {
  await pool.end()
}
