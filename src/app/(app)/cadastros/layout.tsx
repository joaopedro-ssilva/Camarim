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
      <div className="mx-auto w-full max-w-rota px-4 pt-4 sm:px-10 sm:pt-5">
        <nav className="flex gap-7 overflow-x-auto border-b border-linha">
          {SECOES.map((secao) => {
            const ativa = caminho === secao.href
            return (
              <Link
                key={secao.href}
                href={secao.href}
                aria-current={ativa ? 'page' : undefined}
                className={cn(
                  '-mb-px shrink-0 border-b-2 pb-3 pt-1.5 text-base transition-colors',
                  'duration-[var(--dur-1)]',
                  ativa
                    ? 'border-acento font-semibold text-tinta-forte'
                    : 'border-transparent font-medium text-tinta3 hover:text-tinta2',
                )}
              >
                {secao.rotulo}
              </Link>
            )
          })}
        </nav>
      </div>
      {children}
    </>
  )
}
