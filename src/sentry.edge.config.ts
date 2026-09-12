/**
 * Init do Sentry no edge runtime. Só é importado quando há DSN. Hoje nenhuma
 * rota usa edge (todas declaram `runtime = 'nodejs'`), mas o middleware do Next
 * roda no edge, e sem este arquivo um erro lá passaria em branco.
 */
import * as Sentry from '@sentry/nextjs'

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  tracesSampleRate: 0.1,
  environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? 'development',
})
