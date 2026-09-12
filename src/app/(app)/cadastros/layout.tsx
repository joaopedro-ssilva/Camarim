'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'

/**
 * Cadastros globais: o que é digitado uma vez e reusado em todo evento.
 *
 * Aqui as seções SÃO rotas, e não abas de estado local, porque são quatro telas
 * independentes que a pessoa acessa direto por link — diferente das abas do
 * evento, que compartilham o mesmo dado carregado uma vez.
 */
const SECOES = [
  { href: '/cadastros/pessoas', rotulo: 'Pessoas' },
  { href: '/cadastros/categorias', rotulo: 'Categorias' },
  { href: '/cadastros/locais', rotulo: 'Locais' },
  { href: '/cadastros/canais', rotulo: 'Canais' },
] as const

export default function LayoutDeCadastros({ children }: { children: ReactNode }) {
  const caminho = usePathname()

  return (
    <>
      <nav className="flex overflow-x-auto border-b border-linha px-3 sm:px-4">
        {SECOES.map((secao) => (
          <Link
            key={secao.href}
            href={secao.href}
            className={cn(
              'shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-75',
              caminho === secao.href
                ? 'border-acento text-tinta'
                : 'border-transparent text-tinta3 hover:text-tinta2',
            )}
          >
            {secao.rotulo}
          </Link>
        ))}
      </nav>
      {children}
    </>
  )
}
