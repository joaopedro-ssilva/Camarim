import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Suíte que exige DATABASE_URL apontando para um banco descartável.
export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./src/test/integracao/ambiente.ts'],
    include: ['src/test/integracao/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    globals: false,
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
