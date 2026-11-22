'use client'

import { useIsMutating } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { IconeConfere } from '@/components/ui/icones'
import { cn } from '@/lib/ui'

/**
 * "Salvando…" e "Salvo", discretos. UM só, montado pela casca
 * (`layout/casca.tsx`) no canto de baixo do conteúdo: vale para a grade, para o
 * cadastro, para Configurações — toda gravação do sistema passa por ele. Morou
 * dentro das duas grades até 2026-11-19; fora delas, salvar não dizia nada.
 *
 * A edição é otimista (CLAUDE.md seção 7): a célula muda no ato e o servidor
 * confirma por trás. Sem nenhum sinal, a pessoa ficava sem saber se "foi" — e
 * spinner é proibido. Isto é texto pequeno, sem girar nada, que diz o estado
 * da gravação e some sozinho dois segundos depois do "Salvo".
 *
 * Lê o contador de mutações do próprio TanStack Query (`useIsMutating`): pega
 * toda gravação da tela sem cada mutação ter de avisar. Falha não aparece aqui
 * — ela já tem aviso próprio, com a reversão da célula.
 */
export function IndicadorDeSalvamento({ className }: { className?: string }) {
  const emCurso = useIsMutating()
  const [estado, setEstado] = useState<'parado' | 'salvando' | 'salvo'>('parado')
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (relogio.current) clearTimeout(relogio.current)
    if (emCurso > 0) {
      setEstado('salvando')
      return
    }
    setEstado((atual) => (atual === 'salvando' ? 'salvo' : atual))
    relogio.current = setTimeout(() => setEstado('parado'), 2000)
    return () => {
      if (relogio.current) clearTimeout(relogio.current)
    }
  }, [emCurso])

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-1.5 text-xs transition-opacity duration-[var(--dur-2)]',
        estado === 'parado' ? 'opacity-0' : 'opacity-100',
        estado === 'salvo' ? 'text-apurado' : 'text-tinta3',
        className,
      )}
    >
      {estado === 'salvo' ? <IconeConfere className="size-3.5" /> : null}
      {estado === 'salvando' ? 'Salvando…' : estado === 'salvo' ? 'Salvo' : ''}
    </span>
  )
}
