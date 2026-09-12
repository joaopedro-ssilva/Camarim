/**
 * Instrumentação de servidor (Sentry).
 *
 * O Next chama `register()` uma vez, no boot do servidor, e `onRequestError` a
 * cada erro não capturado numa request. Este arquivo é o par dos configs de
 * `next.config.ts`: lá o build é embrulhado, aqui o runtime é iniciado.
 *
 * **Tudo é opcional por design.** Sem `SENTRY_DSN` o `init` não roda e
 * `onRequestError` não faz nada — o mesmo princípio do build. O produto tem de
 * subir em desenvolvimento e no CI sem depender de conta na Sentry; ligar
 * telemetria é decisão de deploy, não requisito de compilação.
 *
 * O import é dinâmico e por runtime porque o edge runtime do Next não carrega
 * o mesmo bundle do Node — importar estático quebraria o edge mesmo com a
 * telemetria desligada.
 */
export async function register() {
  if (!process.env.SENTRY_DSN) return

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config')
  }
  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config')
  }
}

/**
 * Erro não capturado numa request vai para o Sentry com o contexto da rota.
 *
 * É a rede de segurança por baixo do `responder()` de lib/api: o que aquele
 * envelope já trata vira status limpo; o que escapa dele — um erro de infra,
 * uma falha no meio de um Server Component — cai aqui. Sem DSN, `captureRequestError`
 * simplesmente não existe e a função é um no-op.
 */
export async function onRequestError(
  ...args: Parameters<
    typeof import('@sentry/nextjs')['captureRequestError']
  >
) {
  if (!process.env.SENTRY_DSN) return
  const Sentry = await import('@sentry/nextjs')
  Sentry.captureRequestError(...args)
}
