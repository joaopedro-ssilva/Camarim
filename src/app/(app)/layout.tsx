import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Casca } from '@/components/layout/casca'
import { armazenamentoDisponivel } from '@/lib/armazenamento'
import { ehErroApp } from '@/lib/erros'
import { COOKIE_DE_PREFERENCIAS, lerPreferencias } from '@/lib/preferencias'
import { minhasOrganizacoes } from '@/lib/minhas-organizacoes'
import { getContextoOrg } from '@/lib/tenant'

/**
 * Porta de entrada da aplicação. Server Component: a sessão é lida uma vez, no
 * servidor, e o contexto desce para a casca já resolvido.
 *
 * Dois desvios diferentes, e a diferença importa: quem não tem sessão vai para
 * o login; quem tem sessão mas ainda não tem organização vai criar a dele.
 * Mandar os dois para o login faria o segundo entrar em laço infinito.
 */
export default async function LayoutDaAplicacao({ children }: { children: ReactNode }) {
  try {
    const contexto = await getContextoOrg()
    // Cartaz ou Tabela, Pastas ou Lista...: o servidor já desenha no modo escolhido.
    const preferencias = lerPreferencias((await cookies()).get(COOKIE_DE_PREFERENCIAS)?.value)
    const organizacoes = await minhasOrganizacoes(contexto.usuarioId)
    return (
      <Casca
        contexto={contexto}
        organizacoes={organizacoes}
        imagensDisponiveis={armazenamentoDisponivel()}
        preferencias={preferencias}
      >
        {children}
      </Casca>
    )
  } catch (erro) {
    if (ehErroApp(erro) && erro.codigo === 'sem_organizacao') {
      redirect('/criar-organizacao')
    }
    redirect('/entrar')
  }
}
