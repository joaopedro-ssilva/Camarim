/**
 * A própria pessoa sai da organização (Configurações → Equipe, "Sair da
 * organização"). Membro que não quer mais estar numa produtora dependia do dono
 * removê-lo (revisão de 2026-11-19, docs/REVISAO-DE-FLUXOS-E-LGPD.md).
 *
 * Por que não chamar `organization.leave` direto do navegador:
 *
 *  1. Ele pede o `organizationId` no corpo. Aqui o id vem do tenant da sessão
 *     (`getContextoOrg`), como manda a regra 4 do CLAUDE.md.
 *  2. Ele apaga o vínculo SEM passar pelos ganchos de remoção de `lib/auth.ts`
 *     — a restrição de acesso por evento ficaria para trás e o registro da
 *     equipe não saberia da saída. Aqui as duas coisas acontecem como na
 *     remoção feita pelo dono.
 *
 * O dono só sai se houver OUTRO dono: sem dono, ninguém convida, remove ou
 * exclui. O único dono primeiro torna alguém dono (Equipe → "Tornar dono"), ou
 * encerra a organização pela zona de perigo.
 */
import { and, count, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { db } from '@/db'
import { member } from '@/db/schema'
import { auth } from './auth'
import { regraDeNegocio } from './erros'
import { registrarNaEquipe } from './registro-de-equipe'
import { esquecerAcessos } from './saida-da-equipe'
import { getContextoOrg } from './tenant'

export async function sairDaOrganizacao(): Promise<void> {
  const contexto = await getContextoOrg()
  if (contexto.papel === 'owner') {
    // `member` é tabela do Better Auth, fora do RLS: lida como em lib/auth.ts.
    const [donos] = await db
      .select({ total: count() })
      .from(member)
      .where(and(eq(member.organizationId, contexto.organizacaoId), eq(member.role, 'owner')))
    if ((donos?.total ?? 0) < 2) {
      throw regraDeNegocio(
        'você é o único dono; torne outra pessoa dona antes de sair, ou encerre a organização na zona de perigo',
      )
    }
  }

  const membro = await auth.api.leaveOrganization({
    headers: await headers(),
    body: { organizationId: contexto.organizacaoId },
  })

  await esquecerAcessos(contexto.organizacaoId, contexto.usuarioId)
  await registrarNaEquipe({
    organizacaoId: contexto.organizacaoId,
    usuarioId: contexto.usuarioId,
    tabela: 'member',
    registroId: membro.id,
    acao: 'excluiu',
    rotulo: contexto.nomeUsuario,
    // `saiu` muda a frase do registro de "tirou o acesso de" para "saiu da
    // equipe" (modules/auditoria/domain/descrever.ts).
    antes: { role: membro.role, saiu: true },
  })
}
