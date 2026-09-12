/**
 * Init do Sentry no servidor Node. Importado por instrumentation.ts SÓ quando
 * há DSN — este arquivo nunca roda sem telemetria ligada.
 */
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  // O ambiente separa erro de produção de erro de staging no painel. Cai em
  // 'development' quando ninguém definiu, para um teste local não poluir o
  // projeto de produção.
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
})
