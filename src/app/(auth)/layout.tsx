import type { ReactNode } from 'react'
import { Marca } from '@/components/layout/marca'

/**
 * Moldura das telas de entrada. Uma coluna estreita, centralizada, sem menu.
 * Nada de ilustração ou frase de marketing: quem chega aqui quer entrar.
 */
export default function LayoutDeAutenticacao({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        {/* Era o nome em texto solto. Agora é a MESMA peça da barra lateral:
            quem entra vê a marca que vai reencontrar lá dentro. */}
        <Marca className="mb-6" />
        {children}
      </div>
    </main>
  )
}
