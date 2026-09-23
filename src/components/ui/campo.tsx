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
 * Campos de formulário (design system, Componentes, seção 03).
 *
 *  - altura 46, raio 12, rótulo SEMPRE visível acima, em caixa alta pequena.
 *  - foco é anel lima de 3px, sem deslocar o campo.
 *  - erro pinta a borda de rosa e escreve embaixo, em uma linha — não empurra
 *    o resto do formulário.
 *
 * A grade de custos NÃO usa estes campos: lá a célula tem desenho próprio
 * (`grades/celula.tsx`), porque 46px de altura mataria a densidade da tabela.
 */

const BASE_ENTRADA = cn(
  'w-full rounded-[var(--raio)] border border-linha-forte bg-afundado',
  'text-sm text-tinta placeholder:text-tinta3',
  'transition-[border-color,box-shadow,background-color] duration-[var(--dur-1)]',
  'hover:border-[color-mix(in_oklab,var(--linha-forte)_70%,white)]',
  'focus:border-[rgba(188,242,63,0.5)] focus:shadow-[0_0_0_3px_rgba(188,242,63,0.14)] focus:outline-none',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'aria-[invalid=true]:border-[rgba(255,77,109,0.55)] aria-[invalid=true]:bg-[rgba(255,77,109,0.05)]',
)

export const CLASSE_ENTRADA = cn(BASE_ENTRADA, 'h-11.5 px-3.5')

interface PropsCampo {
  rotulo: string
  /** Complemento em caixa de frase ao lado do rótulo: "lista de nomes, combinado". */
  detalhe?: ReactNode
  /** Texto curto de apoio. Some assim que houver erro. */
  ajuda?: ReactNode
  erro?: string | undefined
  obrigatorio?: boolean
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode
  className?: string
}

export function Campo({
  rotulo,
  detalhe,
  ajuda,
  erro,
  obrigatorio,
  children,
  className,
}: PropsCampo) {
  const id = useId()
  const idApoio = `${id}-apoio`
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label.Root htmlFor={id} className="flex items-baseline gap-2">
        <span className="rotulo">
          {rotulo}
          {obrigatorio ? <span className="ml-0.5 text-tinta3">*</span> : null}
        </span>
        {detalhe ? <span className="text-xs text-tinta3">{detalhe}</span> : null}
      </Label.Root>
      {children({ id, 'aria-invalid': Boolean(erro), 'aria-describedby': idApoio })}
      {erro ? (
        <p id={idApoio} role="alert" className="text-xs text-critico first-letter:uppercase">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={idApoio} className="text-xs leading-relaxed text-tinta3">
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
      className={cn(BASE_ENTRADA, 'resize-y px-3.5 py-3 leading-normal', className)}
      {...resto}
    />
  )
})

/**
 * Campo de dinheiro. `inputMode="decimal"` traz o teclado numérico no celular
 * sem precisar de biblioteca de máscara — que a especificação veta e que,
 * neste caso, só atrapalharia quem digita rápido.
 *
 * Com `prefixo` ("R$") ou `sufixo` ("%", "pessoas"), o campo vira uma moldura
 * com o texto fixo de um lado e o número alinhado à direita — é o desenho do
 * "Cachê do DJ" no design system. A moldura reage ao foco do input de dentro.
 *
 * A conversão texto -> centavos acontece no onBlur de quem usa, via
 * `centavosDeTexto` de lib/money.
 */
interface PropsEntradaValor extends InputHTMLAttributes<HTMLInputElement> {
  prefixo?: ReactNode
  sufixo?: ReactNode
}

export const EntradaValor = forwardRef<HTMLInputElement, PropsEntradaValor>(
  function EntradaValor({ className, prefixo, sufixo, ...resto }, ref) {
    if (prefixo === undefined && sufixo === undefined) {
      return (
        <input
          ref={ref}
          inputMode="decimal"
          autoComplete="off"
          className={cn(CLASSE_ENTRADA, 'num text-right font-medium', className)}
          {...resto}
        />
      )
    }
    return (
      <span
        className={cn(
          BASE_ENTRADA,
          'flex h-11.5 items-center gap-2.5 px-3.5',
          'focus-within:border-[rgba(188,242,63,0.5)] focus-within:shadow-[0_0_0_3px_rgba(188,242,63,0.14)]',
          'has-[[aria-invalid=true]]:border-[rgba(255,77,109,0.55)]',
          className,
        )}
      >
        {prefixo !== undefined ? (
          <span className="shrink-0 text-sm text-tinta3">{prefixo}</span>
        ) : null}
        <input
          ref={ref}
          inputMode="decimal"
          autoComplete="off"
          className="num min-w-0 flex-1 bg-transparent text-right font-semibold text-tinta outline-none placeholder:text-tinta3"
          {...resto}
        />
        {sufixo !== undefined ? (
          <span className="shrink-0 text-sm text-tinta3">{sufixo}</span>
        ) : null}
      </span>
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
  return <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>
}
