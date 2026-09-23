'use client'

import * as Toast from '@radix-ui/react-toast'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/ui'

/**
 * Avisos (toast).
 *
 * Existem para um propósito só: contar que uma mutação otimista falhou e foi
 * revertida. Sucesso silencioso é a regra — a linha já apareceu na tela, dizer
 * "salvo com sucesso" é ruído.
 *
 * `acao` permite oferecer desfazer sem abrir modal.
 */
type TipoAviso = 'erro' | 'neutro'

interface Aviso {
  id: number
  tipo: TipoAviso
  titulo: string
  detalhe?: string
  acao?: { texto: string; executar: () => void }
}

interface ContextoAvisos {
  avisar: (aviso: Omit<Aviso, 'id'>) => void
  falhou: (titulo: string, detalhe?: string) => void
}

const Contexto = createContext<ContextoAvisos | null>(null)

export function useAvisos(): ContextoAvisos {
  const contexto = useContext(Contexto)
  if (!contexto) throw new Error('useAvisos precisa estar dentro de ProvedorDeAvisos')
  return contexto
}

export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])

  const avisar = useCallback((aviso: Omit<Aviso, 'id'>) => {
    setAvisos((atuais) => [...atuais, { ...aviso, id: Date.now() + Math.random() }])
  }, [])

  const valor = useMemo<ContextoAvisos>(
    () => ({
      avisar,
      falhou: (titulo, detalhe) => avisar({ tipo: 'erro', titulo, ...(detalhe ? { detalhe } : {}) }),
    }),
    [avisar],
  )

  const fechar = useCallback((id: number) => {
    setAvisos((atuais) => atuais.filter((aviso) => aviso.id !== id))
  }, [])

  return (
    <Contexto.Provider value={valor}>
      <Toast.Provider swipeDirection="right" duration={6000}>
        {children}
        {avisos.map((aviso) => (
          <Toast.Root
            key={aviso.id}
            onOpenChange={(aberto) => {
              if (!aberto) fechar(aviso.id)
            }}
            className={cn(
              'vidro camada-entra flex items-start gap-3.5 rounded-[var(--raio-medio)] px-5 py-4',
              'bg-realce/80',
              'data-[state=closed]:opacity-0 data-[swipe=end]:translate-x-full',
            )}
          >
            {/* O ponto diz o tom antes da palavra: rosa falhou, lima deu certo. */}
            <span
              aria-hidden
              className={cn(
                'mt-1.5 size-2 shrink-0 rounded-full',
                aviso.tipo === 'erro'
                  ? 'bg-critico shadow-[0_0_0_4px_rgba(255,77,109,0.16)]'
                  : 'bg-acento shadow-[0_0_0_4px_rgba(188,242,63,0.16)]',
              )}
            />
            <div className="min-w-0 flex-1">
              <Toast.Title className="text-sm font-semibold text-tinta-forte first-letter:uppercase">
                {aviso.titulo}
              </Toast.Title>
              {aviso.detalhe ? (
                <Toast.Description className="mt-1 text-xs leading-snug text-tinta3">
                  {aviso.detalhe}
                </Toast.Description>
              ) : null}
            </div>
            {aviso.acao ? (
              <Toast.Action
                asChild
                altText={aviso.acao.texto}
                onClick={aviso.acao.executar}
              >
                <button className="shrink-0 text-sm font-semibold text-acento underline-offset-2 hover:underline">
                  {aviso.acao.texto}
                </button>
              </Toast.Action>
            ) : null}
            <Toast.Close
              aria-label="Fechar aviso"
              className="-mr-1.5 -mt-1 grid size-7 shrink-0 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-tinta"
            >
              <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                <path
                  d="M3.5 3.5l7 7M10.5 3.5l-7 7"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport
          className={cn(
            'fixed bottom-0 right-0 z-[60] flex w-[min(26rem,100vw-1rem)] flex-col gap-2',
            'p-3 outline-none',
          )}
        />
      </Toast.Provider>
    </Contexto.Provider>
  )
}
