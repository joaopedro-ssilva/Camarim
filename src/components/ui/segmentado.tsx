'use client'

import { useRef } from 'react'
import type { ReactNode } from 'react'
import { useAtalho } from './atalho'
import { cn } from '@/lib/ui'

/**
 * Controle segmentado e barra de ferramentas em vidro fino (design system,
 * Navegação e "Vidro em uso").
 *
 * É estado local, nunca rota (seção 7 do CLAUDE.md): trocar de segmento não
 * navega e não pode mostrar carregamento.
 *
 * O segmento ativo é um degrau de vidro mais claro — não usa o lima, que fica
 * reservado à ação principal da tela.
 */
export interface OpcaoSegmento<T extends string> {
  valor: T
  rotulo: ReactNode
  /** Texto para leitor de tela quando o rótulo é só número ou ícone. */
  descricao?: string
}

export function ControleSegmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  tamanho = 'md',
  className,
}: {
  opcoes: ReadonlyArray<OpcaoSegmento<T>>
  valor: T
  aoMudar: (valor: T) => void
  /** Nome do grupo para leitor de tela: "Período", "Ordenar por". */
  rotulo: string
  tamanho?: 'md' | 'sm'
  className?: string
}) {
  return (
    <div role="radiogroup" aria-label={rotulo} className={cn('flex shrink-0 gap-0.5', className)}>
      {opcoes.map((opcao) => {
        const ativo = opcao.valor === valor
        return (
          <button
            key={opcao.valor}
            type="button"
            role="radio"
            aria-checked={ativo}
            aria-label={opcao.descricao}
            onClick={() => aoMudar(opcao.valor)}
            className={cn(
              'whitespace-nowrap rounded-[var(--raio)] text-sm transition-colors',
              'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
              tamanho === 'md' ? 'px-4 py-3' : 'px-3.5 py-2',
              ativo
                ? 'segmento-ativo font-semibold text-tinta-forte'
                : 'font-medium text-tinta2 hover:bg-white/[0.04] hover:text-tinta',
            )}
          >
            {opcao.rotulo}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Barra em vidro fino que agrupa busca, segmentos e filtros no topo de uma
 * lista. Raio 18 e respiro de 6px — o controle de dentro parece encaixado.
 */
export function BarraDeVidro({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('vidro-fino flex items-center gap-1.5 rounded-[18px] p-1.5', className)}>
      {children}
    </div>
  )
}

/** Divisor vertical dentro de uma barra de vidro. */
export function DivisorDeBarra() {
  return <span aria-hidden className="mx-1 h-6 w-px shrink-0 bg-white/10" />
}

/**
 * Campo de busca embutido na barra de vidro: poço escuro para o texto digitado
 * ficar legível sobre o vidro.
 */
export function CampoDeBusca({
  valor,
  aoMudar,
  placeholder,
  rotulo,
  className,
  comAtalho = false,
}: {
  valor: string
  aoMudar: (valor: string) => void
  placeholder: string
  rotulo: string
  className?: string
  /**
   * "/" foca este campo — a busca PRINCIPAL da tela. Uma por tela: duas buscas
   * com atalho disputariam a tecla. Esc dentro do campo limpa e sai.
   */
  comAtalho?: boolean
}) {
  const campo = useRef<HTMLInputElement>(null)
  useAtalho('/', () => campo.current?.focus(), {
    descricao: 'Buscar nesta tela',
    ativo: comAtalho,
  })
  return (
    <label
      className={cn(
        'flex h-11 min-w-0 flex-1 items-center gap-3 rounded-[var(--raio)] px-3.5',
        'bg-[rgba(7,6,11,0.55)] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]',
        'focus-within:shadow-[inset_0_1px_3px_rgba(0,0,0,0.45),0_0_0_2px_rgba(188,242,63,0.35)]',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        aria-hidden
        className="size-[18px] shrink-0 text-tinta3"
      >
        <circle cx="10.8" cy="10.8" r="6.6" />
        <path d="M15.6 15.6 20.5 20.5" />
      </svg>
      <span className="sr-only">{rotulo}</span>
      <input
        ref={campo}
        type="search"
        value={valor}
        onChange={(evento) => aoMudar(evento.target.value)}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape' && comAtalho) {
            aoMudar('')
            evento.currentTarget.blur()
          }
        }}
        placeholder={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-tinta outline-none placeholder:text-tinta3"
      />
    </label>
  )
}
