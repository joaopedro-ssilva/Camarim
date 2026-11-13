import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { getContextoOrg } from '@/lib/tenant'
import { NavegacaoDeCadastros } from './navegacao'

/**
 * Cadastros são da produtora inteira. Membro restrito a eventos escolhidos usa
 * categoria, pessoa e local para lançar no evento dele — pela lista de escolha
 * da grade —, mas não abre estas telas: o banco não o deixaria mudar nada nelas
 * (src/db/sql/acesso.sql), e o menu também não as mostra (layout/casca.tsx).
 */
export default async function LayoutDeCadastros({ children }: { children: ReactNode }) {
  const contexto = await getContextoOrg()
  if (contexto.restrito) notFound()
  return <NavegacaoDeCadastros>{children}</NavegacaoDeCadastros>
}
