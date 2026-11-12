# Camarim

Gestão financeira e operacional de eventos noturnos. SaaS multi-tenant, por assinatura.

> `Camarim` é codinome. Aparece só em texto de interface e no `package.json`, para a troca pelo
> nome definitivo ser um find and replace indolor.

## Subir o projeto

Precisa de Node 20.11+ e Docker.

```bash
npm install
cp .env.example .env.local          # ajuste BETTER_AUTH_SECRET
npm run docker:up                   # Postgres na porta 5433
npm run db:migrate                  # migrations + RLS + constraints + papel de aplicação
npm run db:seed                     # organização de exemplo: 7 eventos, um por situação
npm run dev
```

Abra http://localhost:3000 — a raiz é a landing page — e entre em `/entrar` com
**demo@camarim.local** / **camarim123**. Logado, a raiz leva direto ao Início.

Sem `RESEND_API_KEY` os e-mails transacionais vão para o console — dá para percorrer o fluxo de
verificação e de convite sem conta na Resend. Sem `SENTRY_DSN`, o Sentry fica desligado e o
build não depende da conta.

## Comandos

| comando | o que faz |
|---|---|
| `npm run dev` | desenvolvimento |
| `npm run build` | build de produção |
| `npm run verificar` | typecheck + lint + testes + isolamento de tenant |
| `npm run test` | testes unitários das funções puras |
| `npm run test:integracao` | isolamento entre organizações, com banco de verdade |
| `npm run db:generate` | gera migration a partir do schema Drizzle |
| `npm run db:migrate` | aplica migrations, RLS, constraints e papel de aplicação |
| `npm run db:seed` | popula a organização de exemplo |
| `npm run db:reset` | derruba o schema `public` (só banco local) |
| `npm run db:studio` | Drizzle Studio |

## Documentação

- **`CLAUDE.md`** — como o projeto está construído: arquitetura, convenções, regras verificadas
  por lint, estado das fases. Leitura obrigatória antes de escrever código aqui.
- **`docs/especificacao-mvp.md`** — a especificação funcional. Fonte da verdade sobre o que
  construir.
- **`docs/DESAFIOS.md`** — o que este projeto tem de difícil, o que já foi resolvido e a que
  custo, e o que ainda vem pela frente.
- **`docs/AUDITORIA-DE-PRODUTO.md`** e **`docs/PLANO.md`** — a auditoria de produto de
  2026-10-26 e o registro do plano que a executou.
- **`docs/marca/`** — a fonte do favicon e como gerar os PNG.

## Duas URLs de banco

`DATABASE_URL` é o papel de **aplicação** (sem `BYPASSRLS`, não é dono das tabelas).
`DATABASE_URL_ADMIN` é o **dono**, usado só por migration e `drizzle-kit`.

Nunca use a URL de admin como `DATABASE_URL` em produção: superusuário e dono de tabela ignoram
Row Level Security, e o isolamento entre organizações some sem nenhum sinal visível.

## Stack

Next.js 15 (App Router) · TypeScript estrito · Tailwind CSS 4 · Radix UI · TanStack Query e
Table · Recharts · react-hook-form + Zod · Drizzle · PostgreSQL (Neon) · Better Auth com plugin
`organization` · Resend · Vitest · Sentry · Vercel.
