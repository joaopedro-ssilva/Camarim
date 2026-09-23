import type { InputHTMLAttributes, ReactNode } from 'react'
import { Marca } from '@/components/layout/marca'
import { cn } from '@/lib/ui'

/**
 * O cartão das telas de entrada (design system, tela Entrar): vidro espesso
 * sobre o mural de cartazes, a marca no alto e uma frase de abertura em
 * Instrument Serif — a única serifada do sistema, reservada a esta porta.
 *
 * As outras telas de autenticação (cadastro, senha, organização, convite) não
 * têm desenho próprio e nascem daqui, com a mesma moldura e a mesma voz.
 */
export function CartaoDeEntrada({
  titulo,
  apoio,
  children,
  className,
}: {
  /** A frase de abertura. O trecho em `<Destaque>` acende em itálico lima. */
  titulo: ReactNode
  apoio?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'cartao-de-entrada flex w-full max-w-117 flex-col gap-5.5 px-6 pb-7.5 pt-9 sm:px-10',
        className,
      )}
    >
      <Marca />
      <div className="flex flex-col gap-2.5">
        <h1 className="titulo-de-entrada text-tinta-forte">{titulo}</h1>
        {apoio ? <p className="text-md leading-normal text-tinta2">{apoio}</p> : null}
      </div>
      {children}
    </div>
  )
}

/** O trecho da frase de abertura que acende: itálico, lima. */
export function Destaque({ children }: { children: ReactNode }) {
  return <em className="italic text-acento">{children}</em>
}

/**
 * Campo da tela de entrada: 50px, ícone à esquerda e, opcionalmente, um
 * controle à direita (o olho da senha). Mais alto que o campo do sistema
 * porque é o único campo da tela — e o que a pessoa vai digitar todo dia.
 */
export function CampoDaEntrada({
  icone,
  depois,
  invalido = false,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  icone: ReactNode
  depois?: ReactNode
  invalido?: boolean
}) {
  return (
    <span
      className={cn(
        'flex h-12.5 items-center gap-2.5 rounded-[13px] border border-linha-forte bg-[rgba(11,10,17,0.72)] pl-3.5',
        depois ? 'pr-1.5' : 'pr-3.5',
        'transition-[border-color] duration-[var(--dur-1)]',
        'focus-within:border-acento-borda focus-within:shadow-[0_0_0_3px_var(--acento-suave)]',
        invalido && 'border-critico-borda',
      )}
    >
      <span aria-hidden className="grid shrink-0 place-items-center text-tinta3 [&>svg]:size-4.5">
        {icone}
      </span>
      <input
        aria-invalid={invalido || undefined}
        className={cn(
          'min-w-0 flex-1 bg-transparent text-md text-tinta-forte outline-none placeholder:text-tinta3',
          className,
        )}
        {...props}
      />
      {depois}
    </span>
  )
}
