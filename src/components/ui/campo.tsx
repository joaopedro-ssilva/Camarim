'use client'

import * as Label from '@radix-ui/react-label'
import {
  forwardRef,
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { cn } from '@/lib/ui'

/**
 * Campos de formulário.
 *
 * Duas decisões que sustentam a densidade da interface:
 *  - altura de 36px. Cabe mais linha na tela que os 40px habituais sem perder
 *    o alvo de toque, porque no celular usamos a variação em cards.
 *  - erro aparece embaixo, em uma linha, e não empurra o resto do formulário:
 *    o espaço é reservado quando o campo faz parte de uma grade.
 */

export const CLASSE_ENTRADA = cn(
  'w-full rounded-[var(--raio)] border border-linha-forte bg-afundado',
  'px-3 h-9 text-sm text-tinta placeholder:text-tinta3',
  'transition-colors duration-75',
  'hover:border-linha-forte focus:border-acento focus:outline-none',
  'focus-visible:outline-2 focus-visible:outline-foco focus-visible:outline-offset-[-1px]',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'aria-[invalid=true]:border-negativo',
)

interface PropsCampo {
  rotulo: string
  /** Texto curto de apoio. Some assim que houver erro. */
  ajuda?: string
  erro?: string | undefined
  obrigatorio?: boolean
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode
  className?: string
}

export function Campo({ rotulo, ajuda, erro, obrigatorio, children, className }: PropsCampo) {
  const id = useId()
  const idApoio = `${id}-apoio`
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label.Root htmlFor={id} className="text-xs font-medium text-tinta2">
        {rotulo}
        {obrigatorio ? <span className="ml-0.5 text-tinta3">*</span> : null}
      </Label.Root>
      {children({ id, 'aria-invalid': Boolean(erro), 'aria-describedby': idApoio })}
      {erro ? (
        <p id={idApoio} role="alert" className="text-xs text-critico">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={idApoio} className="text-xs text-tinta3">
          {ajuda}
        </p>
      ) : null}
    </div>
  )
}

export const Entrada = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Entrada({ className, ...resto }, ref) {
    return <input ref={ref} className={cn(CLASSE_ENTRADA, className)} {...resto} />
  },
)

export const AreaDeTexto = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(function AreaDeTexto({ className, rows = 3, ...resto }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(CLASSE_ENTRADA, 'h-auto resize-y py-2 leading-relaxed', className)}
      {...resto}
    />
  )
})

/**
 * Campo de dinheiro. `inputMode="decimal"` traz o teclado numérico no celular
 * sem precisar de biblioteca de máscara — que a especificação veta e que,
 * neste caso, só atrapalharia quem digita rápido.
 *
 * A conversão texto -> centavos acontece no onBlur de quem usa, via
 * `centavosDeTexto` de lib/money. Este componente só cuida do alinhamento.
 */
export const EntradaValor = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function EntradaValor({ className, ...resto }, ref) {
    return (
      <input
        ref={ref}
        inputMode="decimal"
        autoComplete="off"
        className={cn(CLASSE_ENTRADA, 'num text-right tracking-tight', className)}
        {...resto}
      />
    )
  },
)

/** Linha de formulário: um campo por linha no celular, dois no desktop. */
export function LinhaDeCampos({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('grid gap-3 sm:grid-cols-2', className)}>{children}</div>
}
