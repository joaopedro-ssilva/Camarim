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
 * O dono não sai: hoje só existe um, e sem ele ninguém convida, remove ou
 * exclui. Transferir a posse é item do ROADMAP; até lá, o caminho do dono é a
 * zona de perigo.
 */
import { headers } from 'next/headers'
import { auth } from './auth'
import { regraDeNegocio } from './erros'
import { registrarNaEquipe } from './registro-de-equipe'
import { esquecerAcessos } from './saida-da-equipe'
import { getContextoOrg } from './tenant'

export async function sairDaOrganizacao(): Promise<void> {
  const contexto = await getContextoOrg()
  if (contexto.papel === 'owner') {
    throw regraDeNegocio(
      'o dono não sai da organização; para encerrá-la, use a zona de perigo em Configurações',
    )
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
