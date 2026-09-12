/**
 * Instrumentação de cliente (Sentry), carregada no navegador.
 *
 * Opt-in pelo DSN público, como o resto: sem `NEXT_PUBLIC_SENTRY_DSN` nada
 * inicializa. `onRouterTransitionStart` é o que o Next 15 usa para instrumentar
 * navegação de App Router; exportá-lo daqui é o contrato esperado pelo
 * framework, e ele é seguro mesmo com o Sentry desligado.
 */
import * as Sentry from '@sentry/nextjs'

if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    // Amostragem conservadora: telemetria de erro é o objetivo, não tracing de
    // performance de toda navegação. Sobe se algum dia precisar investigar.
    tracesSampleRate: 0.1,
    // Sem replay de sessão por padrão: é o recurso mais pesado no cliente e o
    // que mais levanta questão de privacidade. Liga-se sob demanda.
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
