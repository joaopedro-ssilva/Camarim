/**
 * Quem sai da equipe sai sem deixar restrição de acesso para trás.
 *
 * Sem isto, a pessoa removida e convidada de novo como gestora voltaria
 * restrita aos eventos de antes — por uma linha que ninguém mais vê na tela.
 * Volta do zero, como quem entra pela primeira vez.
 *
 * Em `lib/` pelo mesmo motivo de `registro-de-equipe.ts`: quem chama é o gancho
 * do Better Auth em `lib/auth.ts`, e `lib` não importa módulo. Roda sem autor
 * (o sistema), que é quem as policies de acesso.sql deixam limpar.
 */
import { and, eq } from 'drizzle-orm'
import { comOrg } from '@/db/escopo'
import { acessoAEvento, membroRestrito } from '@/db/schema'

export async function esquecerAcessos(organizacaoId: string, usuarioId: string): Promise<void> {
  try {
    await comOrg(organizacaoId, async (tx) => {
      await tx
        .delete(acessoAEvento)
        .where(and(eq(acessoAEvento.organizacaoId, organizacaoId), eq(acessoAEvento.usuarioId, usuarioId)))
      await tx
        .delete(membroRestrito)
        .where(and(eq(membroRestrito.organizacaoId, organizacaoId), eq(membroRestrito.usuarioId, usuarioId)))
    })
  } catch (erro) {
    // A remoção do membro já aconteceu; falhar aqui não a desfaz. Sem vínculo,
    // a pessoa não entra na organização — a linha que sobrou não abre nada.
    console.error('não consegui limpar os acessos de quem saiu da equipe', erro)
    const { registrarNoSentry } = await import('./api')
    await registrarNoSentry(erro)
  }
}
