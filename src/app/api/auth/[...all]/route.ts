/**
 * Todas as rotas do Better Auth. Node runtime obrigatorio: o adapter fala com
 * o Postgres pelo driver pg, que nao roda no Edge.
 */
import { toNextJsHandler } from 'better-auth/next-js'
import { auth } from '@/lib/auth'

export const runtime = 'nodejs'

export const { GET, POST } = toNextJsHandler(auth.handler)
