/**
 * Derruba e recria o schema `public` inteiro. Perde TODOS os dados.
 *
 * `npm run db:reset`
 *
 * Só roda contra banco local. Para rodar contra qualquer outro host é preciso
 * `CONFIRMAR_RESET=sim` explícito — e mesmo assim, num banco de produção a
 * resposta certa é branching do Neon, não isto.
 */
import './env'
import { bancoEhLocal } from './env'

const forcado = process.env.CONFIRMAR_RESET === 'sim'

if (!bancoEhLocal() && !forcado) {
  console.error(
    'Recusado: DATABASE_URL não aponta para localhost.\n' +
      'Se é mesmo o que você quer, rode com CONFIRMAR_RESET=sim.',
  )
  process.exit(1)
}

const { pool } = await import('../src/db/index')

try {
  console.log('→ derrubando schema public')
  await pool.query('drop schema public cascade')
  await pool.query('create schema public')
  await pool.query('create extension if not exists "pgcrypto"')
  console.log('✓ schema limpo. Rode `npm run db:migrate` e `npm run db:seed`.')
} catch (erro) {
  console.error('✗ falha no reset:', erro)
  process.exitCode = 1
} finally {
  await pool.end()
}
