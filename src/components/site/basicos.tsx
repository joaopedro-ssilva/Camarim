import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArteDoCartaz, DESTAQUE_DO_CARTAZ } from '@/components/ui/cartaz'
import { IconeSetaDireita } from '@/components/ui/icones'
import type { CorDeIdentidade } from '@/lib/cores'
import { cn } from '@/lib/ui'

/**
 * Peças comuns da landing page (design da tela Landing).
 *
 * A landing é a PORTA do produto e fala mais alto que o sistema: serifada
 * grande, animação contínua, cor em quase tudo. Tudo isso fica contido aqui e
 * nas classes `site-*` do globals.css — nenhuma destas peças deve aparecer
 * dentro do app.
 *
 * As seções ALTERNAM escuro e claro (`data-tema` em cada uma). As peças daqui
 * leem os tokens, então servem às duas; o que só existe no escuro (cartaz,
 * cartão do site) diz isso no próprio comentário.
 */

/** Largura e calha das seções: 120px de respiro a 1440, 16px no celular. */
export const CONTEINER_DO_SITE = 'mx-auto w-full max-w-300 px-4 sm:px-8 xl:px-0'

/** "— O PROBLEMA": traço e rótulo condensado, na cor da seção. */
export function Sobrancelha({
  children,
  tom = 'lima',
  className,
}: {
  children: ReactNode
  tom?: 'lima' | 'rosa'
  className?: string
}) {
  return (
    <span
      className={cn(
        'site-sobrancelha flex items-center gap-3',
        tom === 'lima' ? 'site-tom-lima' : 'text-critico',
        className,
      )}
    >
      <span aria-hidden className="h-0.5 w-7 rounded-full bg-current" />
      {children}
    </span>
  )
}

/**
 * O trecho do título que acende em itálico: lima por padrão, rosa no problema.
 * Numa seção clara o lima vira marca-texto (`.site-acende`, globals.css).
 */
export function Acende({ children, tom = 'lima' }: { children: ReactNode; tom?: 'lima' | 'rosa' }) {
  return <em className={cn('italic', tom === 'lima' ? 'site-acende' : 'text-critico')}>{children}</em>
}

/**
 * Chamada grande (58px): gel lima para a ação, vidro fino para a alternativa.
 * `href` com `#` é âncora na própria página; o resto vai pelo roteador.
 */
export function Chamada({
  href,
  children,
  variante = 'gel',
  seta = variante === 'gel',
  className,
}: {
  href: string
  children: ReactNode
  variante?: 'gel' | 'vidro'
  seta?: boolean
  className?: string
}) {
  const classes = cn(
    'inline-flex h-14.5 items-center justify-center gap-2.5 whitespace-nowrap rounded-[16px] px-7 text-md font-semibold',
    'transition-[filter,transform] duration-[var(--dur-1)] hover:brightness-110 active:translate-y-px',
    variante === 'gel' ? 'gel-lima' : 'vidro-fino text-tinta',
    className,
  )
  const conteudo = (
    <>
      {children}
      {seta ? <IconeSetaDireita className="size-4.5" /> : null}
    </>
  )
  return href.startsWith('#') ? (
    <a href={href} className={classes}>
      {conteudo}
    </a>
  ) : (
    <Link href={href} className={classes}>
      {conteudo}
    </Link>
  )
}

/**
 * Cartaz pequeno — o mesmo desenho do cartão de evento, reduzido: data no
 * alto, série e edição embaixo. É decorativo; a landing não mostra festa real.
 */
export function CartazPequeno({
  cor,
  data,
  serie,
  edicao,
  semente,
  semMoldura = false,
  className,
}: {
  cor: CorDeIdentidade
  data: string
  serie: string
  edicao: string
  semente: string
  /** Sem canto, borda e sombra: quando o cartaz é o topo de um cartão maior. */
  semMoldura?: boolean
  className?: string
}) {
  return (
    <div
      aria-hidden
      className={cn(
        'grid shrink-0 overflow-hidden',
        !semMoldura && 'rounded-[16px] border border-white/12 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.9)]',
        className,
      )}
    >
      <ArteDoCartaz cor={cor} semente={semente} fundeEm="escuro" />
      <span className="relative flex flex-col gap-1 px-3 pb-3.25 pt-2.75 [grid-area:1/1]">
        <span className="cartaz text-2xs tracking-[0.12em] text-white/90">{data}</span>
        <span className="cartaz cartaz-mini mt-auto text-[#f6f5fa]">
          {serie}
          <span className={cn('block', DESTAQUE_DO_CARTAZ[cor])}>{edicao}</span>
        </span>
      </span>
    </div>
  )
}

/** O cartão sólido escuro — só em seção escura ou dentro de um painel escuro. */
export function CartaoDoSite({
  children,
  brilho,
  className,
}: {
  children: ReactNode
  /** A luz do canto superior direito, em rgb ("110,58,232"). */
  brilho?: string
  className?: string
}) {
  return (
    <article
      className={cn('overflow-hidden rounded-[24px] border border-[#1d1b28] bg-[#0c0b12]', className)}
      style={
        brilho
          ? {
              background: `radial-gradient(360px 240px at 100% 0%, rgba(${brilho},0.14) 0%, rgba(${brilho},0) 70%), #0c0b12`,
            }
          : undefined
      }
    >
      {children}
    </article>
  )
}
