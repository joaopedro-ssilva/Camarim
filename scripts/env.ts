/**
 * Carrega .env.local para os scripts de linha de comando. O Next já faz isso
 * sozinho na aplicação; `tsx` não faz.
 */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

for (const arquivo of ['.env.local', '.env']) {
  const caminho = resolve(process.cwd(), arquivo)
  if (existsSync(caminho)) {
    process.loadEnvFile(caminho)
  }
}

if (!process.env.DATABASE_URL) {
  console.error(
    'DATABASE_URL não definida.\n' +
      'Copie .env.example para .env.local e suba o banco com `npm run docker:up`.',
  )
  process.exit(1)
}

/** true quando a URL aponta para a máquina local — usado pelos scripts destrutivos. */
export function bancoEhLocal(): boolean {
  const url = process.env.DATABASE_URL ?? ''
  return /@(localhost|127\.0\.0\.1|host\.docker\.internal|db)[:/]/.test(url)
}
