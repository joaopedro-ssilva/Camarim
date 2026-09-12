'use client'

import { QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { criarQueryClient } from '@/lib/query'
import { ProvedorDeAvisos } from '@/components/ui/avisos'
import { ProvedorDeAtalhos } from '@/components/ui/atalho'
import { PainelDeAtalhos } from '@/components/ui/painel-de-atalhos'
import { ProvedorDeTema } from './tema'

/**
 * Provedores de cliente. Ficam o mais fundo possível na árvore: o layout raiz
 * continua sendo Server Component, e cada rota carrega seu dado inicial no
 * servidor.
 *
 * `useState` na criação do QueryClient e não módulo de topo: em SSR, um cliente
 * de módulo é compartilhado entre requisições de usuários diferentes — que num
 * produto multi-tenant é vazamento de dados, não detalhe de performance.
 */
export function Provedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(criarQueryClient)

  return (
    <QueryClientProvider client={cliente}>
      <ProvedorDeTema>
        <ProvedorDeAtalhos>
          <ProvedorDeAvisos>
            {children}
            {/* Só se materializa quando há atalho registrado na tela. */}
            <PainelDeAtalhos />
          </ProvedorDeAvisos>
        </ProvedorDeAtalhos>
      </ProvedorDeTema>
    </QueryClientProvider>
  )
}
