/**
 * Os aparelhos em que a pessoa está conectada (Configurações → Sua conta).
 *
 * O `listSessions` do Better Auth devolve o TOKEN de cada sessão ao navegador. Um
 * XSS leria todos de uma vez, então a lista passa por aqui: ao navegador vão só
 * o id, a descrição do aparelho e as datas. O IP também fica de fora, porque
 * ninguém reconhece um aparelho por ele.
 *
 * Encerrar passa pelo próprio Better Auth. A sessão some na hora, mas o aparelho
 * pode continuar até 5 minutos pelo cache assinado do cookie (`cookieCache`,
 * lib/auth.ts), e a tela diz isso.
 */
import { and, desc, eq, gt } from 'drizzle-orm'
import { headers } from 'next/headers'
import { db } from '@/db'
import { session } from '@/db/schema'
import { auth } from './auth'
import { naoAutenticado, naoEncontrado } from './erros'
import { descreverNavegador } from './navegador'

export interface SessaoVisivel {
  id: string
  aparelho: string
  /** Instante em ISO: atravessa a fronteira servidor/cliente sem wire. */
  entrouEm: string
  usadaEm: string
  atual: boolean
}

async function sessaoAtual() {
  const atual = await auth.api.getSession({ headers: await headers() })
  if (!atual) throw naoAutenticado()
  return atual
}

export async function minhasSessoes(): Promise<SessaoVisivel[]> {
  const atual = await sessaoAtual()
  const linhas = await db
    .select({
      id: session.id,
      agente: session.userAgent,
      criadaEm: session.createdAt,
      atualizadaEm: session.updatedAt,
    })
    .from(session)
    .where(and(eq(session.userId, atual.user.id), gt(session.expiresAt, new Date())))
    .orderBy(desc(session.updatedAt))
  return linhas
    .map((linha) => ({
      id: linha.id,
      aparelho: descreverNavegador(linha.agente),
      entrouEm: linha.criadaEm.toISOString(),
      usadaEm: linha.atualizadaEm.toISOString(),
      atual: linha.id === atual.session.id,
    }))
    .sort((a, b) => Number(b.atual) - Number(a.atual))
}

/** Encerra UMA sessão da própria pessoa. O `where` pelo usuário é a autorização. */
export async function encerrarSessao(id: string): Promise<void> {
  const atual = await sessaoAtual()
  const [alvo] = await db
    .select({ token: session.token })
    .from(session)
    .where(and(eq(session.id, id), eq(session.userId, atual.user.id)))
    .limit(1)
  if (!alvo) throw naoEncontrado('sessão')
  await auth.api.revokeSession({ headers: await headers(), body: { token: alvo.token } })
}

export async function encerrarOutrasSessoes(): Promise<void> {
  await sessaoAtual()
  await auth.api.revokeOtherSessions({ headers: await headers() })
}
