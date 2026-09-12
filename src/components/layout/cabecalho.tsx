import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'

/**
 * Cabeçalho de tela. Título, uma linha de contexto e as ações à direita.
 *
 * Hierarquia por peso e espaçamento, não por caixa colorida (seção 10).
 */
export function CabecalhoDePagina({
  titulo,
  apoio,
  acoes,
  voltar,
  className,
}: {
  titulo: ReactNode
  apoio?: ReactNode
  acoes?: ReactNode
  voltar?: ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-linha px-4 py-4 sm:px-6',
        className,
      )}
    >
      <div className="min-w-0">
        {voltar}
        <h1 className="truncate text-lg font-semibold tracking-tight text-tinta">{titulo}</h1>
        {apoio ? <div className="mt-0.5 text-xs text-tinta3">{apoio}</div> : null}
      </div>
      {acoes ? <div className="flex shrink-0 flex-wrap items-center gap-2">{acoes}</div> : null}
    </header>
  )
}

/** Área de conteúdo padrão, com o respiro lateral que o celular precisa. */
export function Conteudo({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('px-4 py-5 sm:px-6', className)}>{children}</div>
}

/**
 * Barra de filtros. Fica logo abaixo do cabeçalho e é sempre estado local:
 * filtro não vira URL nem navegação (seção 9).
 */
export function BarraDeFiltros({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-2 border-b border-linha bg-afundado px-4 py-2 sm:px-6',
        className,
      )}
    >
      {children}
    </div>
  )
}
