/**
 * Leitura do registro de atividade. Só leitura: a tabela não tem UPDATE nem
 * DELETE para o papel da aplicação, e a escrita é do gatilho do banco.
 */
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm'
import { garantirUuid, type Executor } from '@/db/escopo'
import { registroDeAlteracao } from '@/db/schema'
import type { AcaoRegistrada } from '../schema'

export interface LinhaDeAtividade {
  id: string
  /** O instante como o banco escreve, com microssegundos — vira o cursor. */
  emTexto: string
  em: Date
  transacao: number
  usuarioId: string | null
  usuarioNome: string | null
  tabela: string
  acao: AcaoRegistrada
  rotulo: string | null
  eventoId: string | null
  eventoNome: string | null
  antes: Record<string, unknown> | null
  depois: Record<string, unknown> | null
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: {
    cursor?: { em: string; id: string }
    usuarioId?: string
    eventoId?: string
    limite: number
  },
): Promise<LinhaDeAtividade[]> {
  garantirUuid(organizacaoId)
  const t = registroDeAlteracao
  const condicoes = [eq(t.organizacaoId, organizacaoId)]
  if (filtro.usuarioId) condicoes.push(eq(t.usuarioId, filtro.usuarioId))
  if (filtro.eventoId) condicoes.push(eq(t.eventoId, filtro.eventoId))
  if (filtro.cursor) {
    // Comparação de tupla: (em, id) estritamente antes do último item visto.
    condicoes.push(
      sql`(${t.criadoEm}, ${t.id}) < (${filtro.cursor.em}::timestamptz, ${filtro.cursor.id}::uuid)`,
    )
  }

  const linhas = await executor
    .select({
      id: t.id,
      emTexto: sql<string>`${t.criadoEm}::text`,
      em: t.criadoEm,
      transacao: t.transacao,
      usuarioId: t.usuarioId,
      usuarioNome: t.usuarioNome,
      tabela: t.tabela,
      acao: t.acao,
      rotulo: t.rotulo,
      eventoId: t.eventoId,
      eventoNome: t.eventoNome,
      antes: t.antes,
      depois: t.depois,
    })
    .from(t)
    .where(and(...condicoes))
    .orderBy(desc(t.criadoEm), desc(t.id))
    .limit(filtro.limite)

  return linhas.map((linha) => ({
    ...linha,
    acao: linha.acao as AcaoRegistrada,
    antes: linha.antes as Record<string, unknown> | null,
    depois: linha.depois as Record<string, unknown> | null,
  }))
}

/** Quem já aparece no registro — inclusive quem saiu da equipe. */
export async function autores(
  organizacaoId: string,
  executor: Executor,
): Promise<Array<{ id: string; nome: string | null }>> {
  garantirUuid(organizacaoId)
  const t = registroDeAlteracao
  const linhas = await executor
    .selectDistinctOn([t.usuarioId], { id: t.usuarioId, nome: t.usuarioNome })
    .from(t)
    .where(and(eq(t.organizacaoId, organizacaoId), isNotNull(t.usuarioId)))
    .orderBy(t.usuarioId, desc(t.criadoEm))
  return linhas.flatMap((linha) => (linha.id ? [{ id: linha.id, nome: linha.nome }] : []))
}

/** Eventos que têm alguma atividade — inclusive os já excluídos, pelo nome guardado. */
export async function eventosComAtividade(
  organizacaoId: string,
  executor: Executor,
): Promise<Array<{ id: string; nome: string | null }>> {
  garantirUuid(organizacaoId)
  const t = registroDeAlteracao
  const linhas = await executor
    .selectDistinctOn([t.eventoId], { id: t.eventoId, nome: t.eventoNome })
    .from(t)
    .where(and(eq(t.organizacaoId, organizacaoId), isNotNull(t.eventoId)))
    .orderBy(t.eventoId, desc(t.criadoEm))
  return linhas.flatMap((linha) => (linha.id ? [{ id: linha.id, nome: linha.nome }] : []))
}
