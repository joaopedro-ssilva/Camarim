/**
 * Mudanças na EQUIPE para o registro de atividade.
 *
 * Todo o resto do registro é escrito pelo gatilho do banco (auditoria.sql). A
 * equipe não pode ser: `member` e `invitation` são tabelas do Better Auth, sem
 * `organizacao_id` e mexidas fora de `comOrg` — o gatilho não saberia nem de
 * que organização é a linha, nem quem agiu. Então os ganchos do plugin de
 * organização (lib/auth.ts) chamam esta função, que escreve dentro do escopo,
 * como a aplicação faria.
 *
 * Está em `lib/` e não num módulo porque quem chama é `lib/auth.ts`, e a
 * fronteira do ESLint não deixa `lib` importar módulo.
 *
 * Falhar aqui NÃO desfaz a mudança na equipe: o gancho roda depois dela, e
 * devolver erro a quem acabou de remover um membro com sucesso seria mentir. O
 * erro vai para o log e para o Sentry.
 */
import { sql } from 'drizzle-orm'
import { comOrg } from '@/db/escopo'
import { registroDeAlteracao, user } from '@/db/schema'

export interface MudancaNaEquipe {
  organizacaoId: string
  /** Quem agiu. null se não deu para saber — a tela mostra "Sistema". */
  usuarioId: string | null
  tabela: 'member' | 'invitation'
  registroId: string
  acao: 'criou' | 'alterou' | 'excluiu'
  /** Nome de quem entrou ou saiu, ou e-mail do convidado. */
  rotulo: string
  antes?: Record<string, unknown>
  depois?: Record<string, unknown>
}

export async function registrarNaEquipe(mudanca: MudancaNaEquipe): Promise<void> {
  try {
    const escopo = mudanca.usuarioId
      ? { organizacaoId: mudanca.organizacaoId, usuarioId: mudanca.usuarioId }
      : mudanca.organizacaoId
    await comOrg(escopo, async (tx) => {
      await tx.insert(registroDeAlteracao).values({
        organizacaoId: mudanca.organizacaoId,
        usuarioId: mudanca.usuarioId,
        // O nome NA HORA, como o gatilho faz.
        usuarioNome: mudanca.usuarioId ? sqlNomeDoUsuario(mudanca.usuarioId) : null,
        tabela: mudanca.tabela,
        registroId: mudanca.registroId,
        acao: mudanca.acao,
        rotulo: mudanca.rotulo,
        antes: mudanca.antes ?? null,
        depois: mudanca.depois ?? null,
      })
    })
  } catch (erro) {
    console.error('não consegui registrar a mudança na equipe', erro)
    const { registrarNoSentry } = await import('./api')
    await registrarNoSentry(erro)
  }
}

function sqlNomeDoUsuario(usuarioId: string) {
  return sql`(select ${user.name} from ${user} where ${user.id} = ${usuarioId}::uuid)`
}
