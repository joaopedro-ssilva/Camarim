/**
 * Quem vê quais eventos (src/db/schema/acesso.ts, regras em src/db/sql/acesso.sql).
 *
 * Toda função filtra por organização, como qualquer repository. A escrita
 * ainda passa por uma policy que só deixa o DONO conceder ou tirar acesso:
 * se um service esquecer a verificação de papel, o banco recusa.
 */
import { and, count, eq, inArray } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { acessoAEvento, member, membroRestrito } from '@/db/schema'
import type { PapelNoEvento } from '../schema'

/** O membro desta organização, pelo id do vínculo. member não tem RLS: o where é a defesa. */
export async function membroPorId(
  organizacaoId: string,
  executor: Executor,
  membroId: string,
): Promise<{ usuarioId: string; papel: string } | null> {
  const linhas = await executor
    .select({ usuarioId: member.userId, papel: member.role })
    .from(member)
    .where(and(eq(member.organizationId, organizacaoId), eq(member.id, membroId)))
    .limit(1)
  return linhas[0] ?? null
}

export async function estaRestrito(
  organizacaoId: string,
  executor: Executor,
  usuarioId: string,
): Promise<boolean> {
  const linhas = await executor
    .select({ id: membroRestrito.id })
    .from(membroRestrito)
    .where(and(eq(membroRestrito.organizacaoId, organizacaoId), eq(membroRestrito.usuarioId, usuarioId)))
    .limit(1)
  return linhas.length > 0
}

/** Para a lista da equipe: quem está restrito, e a quantos eventos. */
export async function resumoDeRestricoes(
  organizacaoId: string,
  executor: Executor,
): Promise<Map<string, number>> {
  const restritos = await executor
    .select({ usuarioId: membroRestrito.usuarioId })
    .from(membroRestrito)
    .where(eq(membroRestrito.organizacaoId, organizacaoId))
  const ids = restritos.map((linha) => linha.usuarioId)
  const resumo = new Map<string, number>(ids.map((id) => [id, 0]))
  if (ids.length === 0) return resumo

  const contagens = await executor
    .select({ usuarioId: acessoAEvento.usuarioId, eventos: count() })
    .from(acessoAEvento)
    .where(and(eq(acessoAEvento.organizacaoId, organizacaoId), inArray(acessoAEvento.usuarioId, ids)))
    .groupBy(acessoAEvento.usuarioId)
  for (const linha of contagens) resumo.set(linha.usuarioId, Number(linha.eventos))
  return resumo
}

export async function restringir(
  organizacaoId: string,
  executor: Executor,
  usuarioId: string,
  autorId: string,
): Promise<void> {
  await executor
    .insert(membroRestrito)
    .values({ organizacaoId, usuarioId, criadoPor: autorId, atualizadoPor: autorId })
    .onConflictDoNothing()
}

/** Tira a restrição. As liberações por evento ficam guardadas para quando voltar. */
export async function liberarTudo(
  organizacaoId: string,
  executor: Executor,
  usuarioId: string,
): Promise<void> {
  await executor
    .delete(membroRestrito)
    .where(and(eq(membroRestrito.organizacaoId, organizacaoId), eq(membroRestrito.usuarioId, usuarioId)))
}

export async function acessosDoUsuario(
  organizacaoId: string,
  executor: Executor,
  usuarioId: string,
): Promise<Array<{ eventoId: string; papel: PapelNoEvento }>> {
  const linhas = await executor
    .select({ eventoId: acessoAEvento.eventoId, papel: acessoAEvento.papel })
    .from(acessoAEvento)
    .where(and(eq(acessoAEvento.organizacaoId, organizacaoId), eq(acessoAEvento.usuarioId, usuarioId)))
  return linhas.map((linha) => ({
    eventoId: linha.eventoId,
    papel: linha.papel === 'editor' ? 'editor' : 'leitor',
  }))
}

export async function definirAcesso(
  organizacaoId: string,
  executor: Executor,
  dados: { eventoId: string; usuarioId: string; papel: PapelNoEvento; autorId: string },
): Promise<void> {
  await executor
    .insert(acessoAEvento)
    .values({
      organizacaoId,
      eventoId: dados.eventoId,
      usuarioId: dados.usuarioId,
      papel: dados.papel,
      criadoPor: dados.autorId,
      atualizadoPor: dados.autorId,
    })
    .onConflictDoUpdate({
      target: [acessoAEvento.eventoId, acessoAEvento.usuarioId],
      set: { papel: dados.papel, atualizadoPor: dados.autorId },
      // O conflito é pela chave (evento, usuário), que não tem organização: o
      // where garante que a troca nunca toca linha de outra produtora.
      setWhere: eq(acessoAEvento.organizacaoId, organizacaoId),
    })
}

export async function removerAcesso(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
  usuarioId: string,
): Promise<void> {
  await executor
    .delete(acessoAEvento)
    .where(
      and(
        eq(acessoAEvento.organizacaoId, organizacaoId),
        eq(acessoAEvento.eventoId, eventoId),
        eq(acessoAEvento.usuarioId, usuarioId),
      ),
    )
}
