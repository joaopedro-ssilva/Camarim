import Link from 'next/link'
import type { ReactNode } from 'react'
import { IconeVoltar } from '@/components/ui/icones'
import { cn } from '@/lib/ui'

/**
 * Moldura de uma rota: largura máxima, calha lateral e o ritmo vertical do
 * design (34px no topo, 24px entre blocos). Toda tela da aplicação nasce dentro
 * de uma — é o que faz as telas parecerem o mesmo sistema.
 */
export function Rota({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'mx-auto flex w-full max-w-rota flex-col gap-6 px-4 pb-10 pt-6 sm:px-10 sm:pt-8.5',
        className,
      )}
    >
      {children}
    </div>
  )
}

/**
 * Cabeçalho de tela: título em Syne, uma linha de contexto e as ações à
 * direita. Hierarquia por família e peso, não por caixa colorida.
 */
export function CabecalhoDePagina({
  titulo,
  apoio,
  acoes,
  voltar,
  antesDoTitulo,
  depoisDoTitulo,
  className,
}: {
  titulo: ReactNode
  apoio?: ReactNode
  acoes?: ReactNode
  /** Elo de volta acima do título: `<Voltar href="/eventos">Eventos</Voltar>`. */
  voltar?: ReactNode
  /** Emblema antes do título (cabeçalho do evento). */
  antesDoTitulo?: ReactNode
  /** Etiqueta de status ao lado do título. */
  depoisDoTitulo?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-start justify-between gap-x-8 gap-y-4', className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        {voltar ? <div className="mb-2">{voltar}</div> : null}
        <div className="flex min-w-0 items-center gap-4">
          {antesDoTitulo}
          <div className="flex min-w-0 flex-wrap items-center gap-x-3.5 gap-y-1">
            <h1 className="display min-w-0 text-2xl font-bold leading-[1.1] text-tinta-forte">
              {titulo}
            </h1>
            {depoisDoTitulo}
          </div>
        </div>
        {apoio ? <div className="text-xs text-tinta3">{apoio}</div> : null}
      </div>
      {acoes ? <div className="flex max-w-full flex-wrap items-center gap-3">{acoes}</div> : null}
    </header>
  )
}

/** Elo de volta: "← Eventos". */
export function Voltar({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2 text-xs font-medium text-tinta3 transition-colors hover:text-tinta"
    >
      <IconeVoltar className="size-4" />
      {children}
    </Link>
  )
}

/** Área de conteúdo simples, para telas que ainda não usam `Rota`. */
export function Conteudo({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('flex flex-col gap-6', className)}>{children}</div>
}
