/**
 * Único lugar do módulo que fala Drizzle.
 *
 * Regra inviolável nº 3: `organizacaoId` primeiro, sempre, e todo `where`
 * filtra por ele. O RLS é rede de proteção, não substituto.
 *
 * O join com `canal_post` é leitura de nome para exibição, do mesmo tipo que
 * custos já faz com categoria. Nenhum repository de outro módulo é importado.
 */
import { and, asc, eq } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { campanha, canalPost, postPlanejado } from '@/db/schema'
import type { DataISO } from '@/lib/dates'
import type { StatusPost } from '../schema'
import type { CampanhaVisivel } from '../types'

// --------------------------------------------------------------------------
// Campanha
// --------------------------------------------------------------------------

export async function campanhaDoEvento(
  organizacaoId: string,
  executor: Executor,
  eventoId: string,
): Promise<CampanhaVisivel | null> {
  const linhas = await executor
    .select({
      id: campanha.id,
      eventoId: campanha.eventoId,
      nome: campanha.nome,
      dataInicio: campanha.dataInicio,
      dataFim: campanha.dataFim,
    })
    .from(campanha)
    .where(and(eq(campanha.organizacaoId, organizacaoId), eq(campanha.eventoId, eventoId)))
    .limit(1)

  const linha = linhas[0]
  if (!linha) return null
  return {
    ...linha,
    dataInicio: linha.dataInicio as DataISO,
    dataFim: linha.dataFim as DataISO,
  }
}

export async function campanhaPorId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<CampanhaVisivel | null> {
  const linhas = await executor
    .select({
      id: campanha.id,
      eventoId: campanha.eventoId,
      nome: campanha.nome,
      dataInicio: campanha.dataInicio,
      dataFim: campanha.dataFim,
    })
    .from(campanha)
    .where(and(eq(campanha.organizacaoId, organizacaoId), eq(campanha.id, id)))
    .limit(1)

  const linha = linhas[0]
  if (!linha) return null
  return {
    ...linha,
    dataInicio: linha.dataInicio as DataISO,
    dataFim: linha.dataFim as DataISO,
  }
}

export async function inserirCampanha(
  organizacaoId: string,
  executor: Executor,
  dados: {
    eventoId: string
    nome: string | null
    dataInicio: string
    dataFim: string
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(campanha)
    .values({
      organizacaoId,
      eventoId: dados.eventoId,
      nome: dados.nome,
      dataInicio: dados.dataInicio,
      dataFim: dados.dataFim,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: campanha.id })

  const criada = linhas[0]
  if (!criada) throw new Error('insert de campanha não devolveu id')
  return criada.id
}

export async function atualizarCampanha(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    nome?: string | null | undefined
    dataInicio?: string | undefined
    dataFim?: string | undefined
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(campanha)
    .set({
      ...(dados.nome !== undefined && { nome: dados.nome }),
      ...(dados.dataInicio !== undefined && { dataInicio: dados.dataInicio }),
      ...(dados.dataFim !== undefined && { dataFim: dados.dataFim }),
      atualizadoPor: dados.atualizadoPor,
    })
    .where(and(eq(campanha.organizacaoId, organizacaoId), eq(campanha.id, id)))
    .returning({ id: campanha.id })

  return linhas.length > 0
}

// --------------------------------------------------------------------------
// Posts
// --------------------------------------------------------------------------

export interface LinhaDePost {
  id: string
  campanhaId: string
  canalId: string
  canalNome: string
  dataHora: Date
  titulo: string | null
  observacao: string | null
  status: StatusPost
}

const colunasDePost = {
  id: postPlanejado.id,
  campanhaId: postPlanejado.campanhaId,
  canalId: postPlanejado.canalId,
  canalNome: canalPost.nome,
  dataHora: postPlanejado.dataHora,
  titulo: postPlanejado.titulo,
  observacao: postPlanejado.observacao,
  status: postPlanejado.status,
}

export async function postsDaCampanha(
  organizacaoId: string,
  executor: Executor,
  campanhaId: string,
): Promise<LinhaDePost[]> {
  return executor
    .select(colunasDePost)
    .from(postPlanejado)
    .innerJoin(canalPost, eq(canalPost.id, postPlanejado.canalId))
    .where(
      and(
        eq(postPlanejado.organizacaoId, organizacaoId),
        eq(postPlanejado.campanhaId, campanhaId),
      ),
    )
    .orderBy(asc(postPlanejado.dataHora))
}

export async function postPorId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<LinhaDePost | null> {
  const linhas = await executor
    .select(colunasDePost)
    .from(postPlanejado)
    .innerJoin(canalPost, eq(canalPost.id, postPlanejado.canalId))
    .where(and(eq(postPlanejado.organizacaoId, organizacaoId), eq(postPlanejado.id, id)))
    .limit(1)

  return linhas[0] ?? null
}

export async function inserirPost(
  organizacaoId: string,
  executor: Executor,
  dados: {
    campanhaId: string
    canalId: string
    dataHora: Date
    titulo: string | null
    observacao: string | null
    criadoPor: string
  },
): Promise<string> {
  const linhas = await executor
    .insert(postPlanejado)
    .values({
      organizacaoId,
      campanhaId: dados.campanhaId,
      canalId: dados.canalId,
      dataHora: dados.dataHora,
      titulo: dados.titulo,
      observacao: dados.observacao,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: postPlanejado.id })

  const criado = linhas[0]
  if (!criado) throw new Error('insert de post não devolveu id')
  return criado.id
}

export async function atualizarPost(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: {
    canalId?: string | undefined
    dataHora?: Date | undefined
    titulo?: string | null | undefined
    observacao?: string | null | undefined
    status?: StatusPost | undefined
    atualizadoPor: string
  },
): Promise<boolean> {
  const linhas = await executor
    .update(postPlanejado)
    .set({
      ...(dados.canalId !== undefined && { canalId: dados.canalId }),
      ...(dados.dataHora !== undefined && { dataHora: dados.dataHora }),
      ...(dados.titulo !== undefined && { titulo: dados.titulo }),
      ...(dados.observacao !== undefined && { observacao: dados.observacao }),
      ...(dados.status !== undefined && { status: dados.status }),
      atualizadoPor: dados.atualizadoPor,
    })
    .where(and(eq(postPlanejado.organizacaoId, organizacaoId), eq(postPlanejado.id, id)))
    .returning({ id: postPlanejado.id })

  return linhas.length > 0
}

export async function excluirPost(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(postPlanejado)
    .where(and(eq(postPlanejado.organizacaoId, organizacaoId), eq(postPlanejado.id, id)))
    .returning({ id: postPlanejado.id })

  return linhas.length > 0
}
