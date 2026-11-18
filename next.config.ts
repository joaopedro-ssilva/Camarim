import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs'

const config: NextConfig = {
  reactStrictMode: true,
  // Imagem Docker enxuta: o build leva só o servidor e os pacotes que ele usa
  // (docs/DEPLOY-VPS.md). Na Vercel isto não muda nada.
  output: 'standalone',
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },
  serverExternalPackages: ['pg'],
  // O indicador de dev fica no canto inferior esquerdo por padrão, exatamente
  // sobre o rodapé da barra lateral. Movido para não esconder a interface.
  devIndicators: { position: 'bottom-right' },
}

// Sentry só embrulha o build quando há DSN configurado. Sem isso o build local
// e o CI não dependem de conta na Sentry.
export default process.env.SENTRY_DSN
  ? withSentryConfig(config, {
      silent: true,
      disableLogger: true,
      widenClientFileUpload: false,
    })
  : config
