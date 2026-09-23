import type { ReactNode } from 'react'
import { Marca } from '@/components/layout/marca'

/**
 * Moldura das telas de entrada. Uma coluna estreita e centralizada sobre a luz
 * de palco, sem menu — a primeira coisa que se vê é a mesma marca da barra
 * lateral. Nada de ilustração ou frase de marketing: quem chega aqui quer
 * entrar.
 */
export default function LayoutDeAutenticacao({ children }: { children: ReactNode }) {
  return (
    <main className="palco flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <Marca tamanho="grande" className="mb-8 justify-center" />
        {children}
        <p className="mt-6 text-center text-xs text-tinta3">Gestão financeira de festas e eventos</p>
      </div>
    </main>
  )
}
