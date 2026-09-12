import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'drizzle-kit'

// drizzle-kit roda fora do Next e não lê .env.local sozinho.
for (const arquivo of ['.env.local', '.env']) {
  const caminho = resolve(process.cwd(), arquivo)
  if (existsSync(caminho)) process.loadEnvFile(caminho)
}

// drizzle-kit faz DDL: usa o dono das tabelas, não o papel da aplicação.
const url = process.env.DATABASE_URL_ADMIN ?? process.env.DATABASE_URL

if (!url) {
  throw new Error('DATABASE_URL não definida. Copie .env.example para .env.local.')
}

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: { url },
  casing: 'snake_case',
  verbose: true,
  strict: true,
})
