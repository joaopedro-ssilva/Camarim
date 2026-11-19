/**
 * Excluir a própria conta (Configurações → "Excluir minha conta").
 *
 * A exclusão em si é do Better Auth (`/delete-user`, com a senha): ele apaga a
 * sessão, o login e o usuário, e as chaves estrangeiras levam junto os vínculos
 * de equipe e as liberações de acesso. O que mora AQUI é a pergunta que ele não
 * sabe responder — o que acontece com as organizações de que a pessoa é dona:
 *
 *  - dona com OUTRO dono: nada. A organização segue com quem fica.
 *  - dona ÚNICA, mas com equipe: RECUSA. Apagar a conta deixaria uma produtora
 *    com gente dentro e ninguém que convide, remova ou exclua. A pessoa torna
 *    alguém dono antes (Equipe → "Tornar dono").
 *  - dona e ÚNICA pessoa: a organização é excluída junto, com as imagens — não
 *    sobra ninguém que a veja. A tela avisa antes, pelo nome, e oferece exportar.
 *
 * `prepararExclusaoDaConta` roda no gancho `beforeDelete` (lib/auth.ts), e não
 * numa rota nossa: o endpoint do Better Auth é chamável direto pelo navegador, e
 * a regra tem de valer por qualquer caminho. A senha já foi conferida quando o
 * gancho roda.
 *
 * O que fica depois (e a política de privacidade diz): o registro de acesso, por
 * seis meses (Marco Civil), e o nome da pessoa no registro de atividade das
 * organizações que continuam — é o histórico de quem fez o quê nelas.
 */
import { and, eq, inArray, ne } from 'drizzle-orm'
import { APIError } from 'better-auth/api'
import { db } from '@/db'
import { member, organization } from '@/db/schema'
import { apagarImagensDaOrganizacao } from './armazenamento'

export interface SituacaoDaConta {
  /** Organizações em que a pessoa é a única dona e há mais gente: impedem. */
  impedem: string[]
  /** Organizações em que a pessoa está sozinha: são excluídas junto. */
  vaoJunto: string[]
}

async function analisar(
  usuarioId: string,
): Promise<{ impedem: Array<{ id: string; nome: string }>; vaoJunto: Array<{ id: string; nome: string }> }> {
  // `member` e `organization` são do Better Auth, fora do RLS.
  const minhas = await db
    .select({ id: organization.id, nome: organization.name })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(and(eq(member.userId, usuarioId), eq(member.role, 'owner')))
  if (minhas.length === 0) return { impedem: [], vaoJunto: [] }

  const outros = await db
    .select({ organizacaoId: member.organizationId, papel: member.role })
    .from(member)
    .where(
      and(
        inArray(
          member.organizationId,
          minhas.map((org) => org.id),
        ),
        ne(member.userId, usuarioId),
      ),
    )

  const impedem: Array<{ id: string; nome: string }> = []
  const vaoJunto: Array<{ id: string; nome: string }> = []
  for (const org of minhas) {
    const dela = outros.filter((linha) => linha.organizacaoId === org.id)
    if (dela.length === 0) vaoJunto.push(org)
    else if (!dela.some((linha) => linha.papel === 'owner')) impedem.push(org)
  }
  return { impedem, vaoJunto }
}

/** Para a tela: o que impede e o que vai junto, pelo nome. */
export async function situacaoParaExcluirConta(usuarioId: string): Promise<SituacaoDaConta> {
  const { impedem, vaoJunto } = await analisar(usuarioId)
  return { impedem: impedem.map((org) => org.nome), vaoJunto: vaoJunto.map((org) => org.nome) }
}

export async function prepararExclusaoDaConta(usuarioId: string): Promise<void> {
  const { impedem, vaoJunto } = await analisar(usuarioId)
  const primeira = impedem[0]
  if (primeira) {
    throw new APIError('BAD_REQUEST', {
      code: 'DONO_UNICO',
      message: `você é o único dono da ${primeira.nome}; torne outra pessoa dona antes de excluir a sua conta`,
    })
  }
  for (const org of vaoJunto) {
    // A cascata do banco leva eventos, cadastros e o registro de atividade; as
    // imagens moram fora do banco e saem à mão, como em afterDeleteOrganization.
    await db.delete(organization).where(eq(organization.id, org.id))
    await apagarImagensDaOrganizacao(org.id)
  }
}
