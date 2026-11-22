/**
 * Perfil da organizacao: a extensao 1-para-1 de `organization`, para nao tocar
 * no schema gerado pelo Better Auth.
 */
import { and, asc, eq, isNull } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import { invitation, member, organization, perfilOrganizacao, user } from '@/db/schema'
import type { AjustesDeTela } from '../schema'
import type { ConviteVisivel, MembroVisivel } from '../types'

export type LinhaDePerfil = AjustesDeTela & {
  nomeFantasia: string | null
  logoUrl: string | null
  timezone: string
  criadoEm: Date
  onboardingEm: Date | null
}

export async function obterPerfil(
  organizacaoId: string,
  executor: Executor,
): Promise<LinhaDePerfil | null> {
  const linhas = await executor
    .select({
      nomeFantasia: perfilOrganizacao.nomeFantasia,
      logoUrl: perfilOrganizacao.logoUrl,
      timezone: perfilOrganizacao.timezone,
      criadoEm: perfilOrganizacao.criadoEm,
      usarOrcamento: perfilOrganizacao.usarOrcamento,
      mostrarContasAPagar: perfilOrganizacao.mostrarContasAPagar,
      mostrarDivulgacao: perfilOrganizacao.mostrarDivulgacao,
      mostrarVendasExternas: perfilOrganizacao.mostrarVendasExternas,
      mostrarPontoDeEquilibrio: perfilOrganizacao.mostrarPontoDeEquilibrio,
      mostrarComparativo: perfilOrganizacao.mostrarComparativo,
      mostrarMensal: perfilOrganizacao.mostrarMensal,
      mostrarEstoque: perfilOrganizacao.mostrarEstoque,
      mostrarPessoaNoCusto: perfilOrganizacao.mostrarPessoaNoCusto,
      onboardingEm: perfilOrganizacao.onboardingEm,
    })
    .from(perfilOrganizacao)
    .where(eq(perfilOrganizacao.organizacaoId, organizacaoId))
    .limit(1)
  return linhas[0] ?? null
}

/** Idempotente: rodar duas vezes nao duplica nem sobrescreve o que ja existe. */
export async function garantirPerfil(
  organizacaoId: string,
  executor: Executor,
  timezone: string,
): Promise<void> {
  await executor
    .insert(perfilOrganizacao)
    .values({ organizacaoId, timezone })
    .onConflictDoNothing({ target: perfilOrganizacao.organizacaoId })
}

/**
 * Grava os ajustes de tela.
 *
 * Escreve os oito de uma vez, e nao "os que mudaram": a tela de Configuracoes
 * manda o estado completo dos interruptores, e PATCH parcial de booleano abre a
 * porta para dois cliques rapidos gravarem estados misturados.
 */
export async function atualizarAjustes(
  organizacaoId: string,
  executor: Executor,
  ajustes: AjustesDeTela,
): Promise<void> {
  await executor
    .update(perfilOrganizacao)
    .set(ajustes)
    .where(eq(perfilOrganizacao.organizacaoId, organizacaoId))
}

/**
 * Carimba o fim das perguntas iniciais. Idempotente por `where`: so grava se
 * ainda estava nulo, para responder de novo nao reescrever a data original.
 */
export async function marcarOnboarding(
  organizacaoId: string,
  executor: Executor,
  quando: Date,
): Promise<void> {
  await executor
    .update(perfilOrganizacao)
    .set({ onboardingEm: quando })
    .where(
      and(
        eq(perfilOrganizacao.organizacaoId, organizacaoId),
        isNull(perfilOrganizacao.onboardingEm),
      ),
    )
}

export async function atualizarPerfil(
  organizacaoId: string,
  executor: Executor,
  dados: { nomeFantasia?: string | null; timezone?: string; logoUrl?: string | null },
): Promise<void> {
  await executor
    .update(perfilOrganizacao)
    .set({
      ...(dados.nomeFantasia !== undefined && { nomeFantasia: dados.nomeFantasia }),
      ...(dados.logoUrl !== undefined && { logoUrl: dados.logoUrl }),
      ...(dados.timezone !== undefined && { timezone: dados.timezone }),
    })
    .where(eq(perfilOrganizacao.organizacaoId, organizacaoId))
}

/**
 * Renomeia a organização. `organization` é do Better Auth e não tem RLS (ver
 * abaixo): o `where` por id é a proteção inteira, e o id vem da sessão.
 */
export async function renomear(
  organizacaoId: string,
  executor: Executor,
  nome: string,
): Promise<boolean> {
  const linhas = await executor
    .update(organization)
    .set({ name: nome })
    .where(eq(organization.id, organizacaoId))
    .returning({ id: organization.id })
  return linhas.length > 0
}

/**
 * Membros e convites da organização.
 *
 * Estas tabelas são do Better Auth e **não têm RLS**: elas não seguem a
 * convenção `organizacao_id` que `rls.sql` varre, e ligá-lo ali quebraria o
 * login, que precisa ler `member` antes de existir contexto de organização.
 *
 * A consequência é direta: aqui o `where` por `organizationId` é a ÚNICA
 * proteção, não a primeira de duas. Por isso o teste de isolamento cobre estas
 * funções explicitamente — o que nas outras tabelas é redundância, aqui é a
 * defesa inteira.
 */
export async function listarMembros(
  organizacaoId: string,
  executor: Executor,
): Promise<Omit<MembroVisivel, 'restrito' | 'eventosLiberados'>[]> {
  return executor
    .select({
      id: member.id,
      usuarioId: member.userId,
      nome: user.name,
      email: user.email,
      papel: member.role,
      desde: member.createdAt,
    })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(eq(member.organizationId, organizacaoId))
    .orderBy(asc(member.createdAt))
}

export async function listarConvites(
  organizacaoId: string,
  executor: Executor,
): Promise<ConviteVisivel[]> {
  return executor
    .select({
      id: invitation.id,
      email: invitation.email,
      papel: invitation.role,
      status: invitation.status,
      expiraEm: invitation.expiresAt,
    })
    .from(invitation)
    .where(and(eq(invitation.organizationId, organizacaoId), eq(invitation.status, 'pending')))
    .orderBy(asc(invitation.expiresAt))
}

/**
 * Um convite pelo id, SEM organização no contexto.
 *
 * Esta é a única função do projeto que não recebe `organizacaoId`, e não é
 * descuido: quem abre um link de convite **ainda não é membro de nada**. Exigir
 * o tenant aqui tornaria impossível responder à pergunta "para onde este link
 * me convida?".
 *
 * O que ela devolve é deliberadamente o mínimo para desenhar a tela — nome da
 * organização, e-mail convidado, papel, validade. Nenhum dado financeiro, e
 * nada que dependa de ser membro. O id do convite é um uuid aleatório, e o
 * aceite continua sendo verificado pelo Better Auth contra o e-mail da sessão.
 */
export interface ConviteAberto {
  id: string
  email: string
  papel: string | null
  status: string
  expiraEm: Date
  organizacaoNome: string
}

export async function convitePorId(
  executor: Executor,
  id: string,
): Promise<ConviteAberto | null> {
  const linhas = await executor
    .select({
      id: invitation.id,
      email: invitation.email,
      papel: invitation.role,
      status: invitation.status,
      expiraEm: invitation.expiresAt,
      organizacaoNome: organization.name,
    })
    .from(invitation)
    .innerJoin(organization, eq(organization.id, invitation.organizationId))
    .where(eq(invitation.id, id))
    .limit(1)

  return linhas[0] ?? null
}
