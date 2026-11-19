# syntax=docker/dockerfile:1.7
#
# Imagem do sistema para a VPS (docs/DEPLOY-VPS.md). Dois alvos:
#
#   app     o servidor Next em modo "standalone": só o que ele usa, sem o
#           node_modules inteiro, rodando sem root.
#   migrar  roda `npm run db:migrate` (migrations, RLS, acesso, constraints,
#           auditoria e o papel camarim_app) e sai. O compose o executa ANTES
#           do app — a ordem "migration primeiro" deixa de depender de memória.
#
# node:24-alpine tem imagem oficial para ARM64 (a VPS da Oracle é Ampere), e o
# sharp tem binário pronto para linuxmusl-arm64: o build é nativo, sem QEMU.

FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    NPM_CONFIG_FUND=false

# ---------------------------------------------------------------- dependências
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---------------------------------------------------------------- build
FROM deps AS build
COPY . .
# NEXT_PUBLIC_* entram no JavaScript do navegador NO BUILD, não na execução:
# por isso o domínio vem como argumento de build.
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_SENTRY_DSN=""
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
# O build importa módulos que exigem estas variáveis, mas não conecta em nada.
# Valores de fachada, só neste estágio — não vão para a imagem final.
RUN DATABASE_URL=postgresql://construcao@127.0.0.1:1/construcao \
    BETTER_AUTH_SECRET=valor-de-fachada-somente-para-o-build-do-next \
    npm run build

# ---------------------------------------------------------------- migrar
FROM base AS migrar
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY scripts ./scripts
COPY src/db ./src/db
CMD ["npm", "run", "db:migrate"]

# ---------------------------------------------------------------- app
FROM base AS app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0
RUN addgroup -S -g 1001 camarim && adduser -S -u 1001 -G camarim camarim
COPY --from=build --chown=camarim:camarim /app/.next/standalone ./
COPY --from=build --chown=camarim:camarim /app/.next/static ./.next/static
# O standalone não leva a pasta public (ícones do manifesto): vai à parte.
COPY --from=build --chown=camarim:camarim /app/public ./public
USER camarim
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/saude >/dev/null || exit 1
CMD ["node", "server.js"]
