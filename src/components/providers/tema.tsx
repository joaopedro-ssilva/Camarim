'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { CHAVE_TEMA, type Tema } from '@/lib/tema'

/**
 * Tema escuro por padrão, claro disponível (seção 10).
 *
 * A preferência do sistema operacional é ignorada de propósito: o contexto de
 * uso é operação noturna, e o padrão do produto é escuro mesmo para quem usa o
 * computador no claro. Quem quiser claro troca uma vez e fica gravado.
 *
 * O flash de tema errado é evitado pelo script inline em app/layout.tsx, que
 * roda antes da primeira pintura. Este provedor só cuida da troca.
 */
export type { Tema }

interface ContextoTema {
  tema: Tema
  alternar: () => void
}

const Contexto = createContext<ContextoTema | null>(null)

export function useTema(): ContextoTema {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useTema precisa estar dentro de ProvedorDeTema')
  return contexto
}

export function ProvedorDeTema({ children }: { children: ReactNode }) {
  const [tema, setTema] = useState<Tema>('escuro')

  // Lê o que o script inline já aplicou no <html>, para o estado do React
  // bater com o DOM sem provocar diferença entre servidor e cliente.
  useEffect(() => {
    const atual = document.documentElement.dataset.tema
    if (atual === 'claro' || atual === 'escuro') setTema(atual)
  }, [])

  const alternar = useCallback(() => {
    setTema((anterior) => {
      const proximo: Tema = anterior === 'escuro' ? 'claro' : 'escuro'
      document.documentElement.dataset.tema = proximo
      try {
        localStorage.setItem(CHAVE_TEMA, proximo)
      } catch {
        // Navegador com armazenamento bloqueado: o tema vale só para esta aba.
      }
      return proximo
    })
  }, [])

  const valor = useMemo(() => ({ tema, alternar }), [tema, alternar])

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
