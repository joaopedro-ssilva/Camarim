'use client'

import * as Switch from '@radix-ui/react-switch'
import { cn } from '@/lib/ui'

/**
 * Interruptor liga/desliga (design system, "Contar outras receitas" no ponto
 * de equilíbrio). Trilho em poço; ligado, o trilho vira lima e o botão desliza.
 * Anima só `transform`.
 */
export function Interruptor({
  ligado,
  aoMudar,
  rotulo,
  desabilitado,
  id,
  className,
}: {
  ligado: boolean
  aoMudar: (ligado: boolean) => void
  /** Nome para leitor de tela quando não há <label> apontando para o id. */
  rotulo?: string
  desabilitado?: boolean
  id?: string
  className?: string
}) {
  return (
    <Switch.Root
      id={id}
      checked={ligado}
      onCheckedChange={aoMudar}
      disabled={desabilitado}
      aria-label={rotulo}
      className={cn(
        'relative inline-flex h-6.5 w-11.5 shrink-0 items-center rounded-full border px-0.5',
        'transition-colors duration-[var(--dur-2)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=unchecked]:border-linha-forte data-[state=unchecked]:bg-afundado',
        'data-[state=checked]:border-transparent data-[state=checked]:bg-acento',
        className,
      )}
    >
      <Switch.Thumb
        className={cn(
          'block size-5 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.5)]',
          'transition-transform duration-[var(--dur-2)] ease-[var(--ease-padrao)]',
          'data-[state=unchecked]:translate-x-0 data-[state=unchecked]:bg-tinta3',
          'data-[state=checked]:translate-x-5 data-[state=checked]:bg-[var(--sobre-acento)]',
        )}
      />
    </Switch.Root>
  )
}
