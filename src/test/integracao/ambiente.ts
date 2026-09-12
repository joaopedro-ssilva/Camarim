/**
 * Carrega .env.local antes de qualquer import tocar o banco.
 * Roda como `setupFiles` do Vitest, ou seja, antes do arquivo de teste.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

for (const arquivo of ['.env.local', '.env']) {
  const caminho = resolve(process.cwd(), arquivo)
  if (existsSync(caminho)) process.loadEnvFile(caminho)
}

if (!process.env.DATABASE_URL) {
  throw new Error(
    'A suite de integracao precisa de DATABASE_URL apontando para um banco descartavel.\n' +
      'Suba o banco local com `npm run docker:up && npm run db:migrate`.',
  )
}
