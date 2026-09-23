'use client'

import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { formatarBRL, formatarPercentual, type Bps, type Centavos } from '@/lib/money'

/**
 * Peças pequenas e muito repetidas. Ficam juntas de propósito: um arquivo por
 * componente de dez linhas só espalha import.
 *
 * Vocabulário do design system (Componentes, seções 04 a 09).
 */

/**
 * Superfície SÓLIDA: tabela, formulário, lista. "Vidro resume, sólido comprova"
 * — onde há dado para conferir, a superfície é opaca.
 *
 * `titulo` e `apoio` montam o cabeçalho do design ("Agenda", "Custos fixos ·
 * 3 ativos em setembro"); `acao` fica à direita.
 */
export function Painel({
  children,
  className,
  titulo,
  apoio,
  acao,
}: {
  children: ReactNode
  className?: string
  titulo?: ReactNode
  apoio?: ReactNode
  acao?: ReactNode
}) {
  return (
    <section className={cn('overflow-hidden rounded-[var(--raio-grande)] solido', className)}>
      {titulo || acao ? (
        <header className="flex items-center justify-between gap-4 px-6 pb-4 pt-5">
          <div className="min-w-0">
            {titulo ? (
              <h2 className="text-lg font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h2>
            ) : null}
            {apoio ? <p className="mt-0.5 text-xs text-tinta3">{apoio}</p> : null}
          </div>
          {acao}
        </header>
      ) : null}
      {children}
    </section>
  )
}

/**
 * Superfície de VIDRO: card-herói, indicador, aviso. Só no topo da tela e no
 * que flutua — nunca atrás de uma tabela.
 */
export function Vidro({
  children,
  className,
  como: Elemento = 'section',
}: {
  children: ReactNode
  className?: string
  como?: 'section' | 'div' | 'article'
}) {
  return (
    <Elemento className={cn('vidro rounded-[var(--raio-grande)]', className)}>{children}</Elemento>
  )
}

/**
 * Etiqueta em pílula: status, tipo, uso. Fundo a 12% e borda a 30% do tom,
 * texto no tom cheio. O ponto à esquerda é o que permite varrer uma coluna de
 * status sem ler palavra por palavra.
 */
export type TomEtiqueta =
  | 'neutro'
  | 'apagado'
  | 'atencao'
  | 'negativo'
  | 'acento'
  | 'pronto'
  | 'violeta'
  | 'lilas'
  /** Sem cor própria: quem chama pinta com a identidade (tipo de pessoa). */
  | 'livre'
  // Aliases antigos: orçado é violeta, realizado é lima (regra 2 do design).
  | 'orcado'
  | 'realizado'

const TONS: Record<TomEtiqueta, string> = {
  neutro: 'bg-[rgba(184,179,206,0.12)] border-[rgba(184,179,206,0.30)] text-tinta2',
  apagado: 'bg-[rgba(143,138,172,0.13)] border-[rgba(143,138,172,0.34)] text-tinta3',
  atencao: 'bg-atencao-suave border-atencao-borda text-atencao',
  negativo: 'bg-critico-suave border-critico-borda text-critico',
  acento: 'bg-acento-suave border-acento-borda text-acento',
  pronto: 'bg-acento-suave border-acento-borda text-acento',
  violeta: 'bg-violeta-suave border-violeta-borda text-violeta',
  lilas: 'bg-violeta-suave border-violeta-borda text-previsto',
  livre: '',
  orcado: 'bg-violeta-suave border-violeta-borda text-violeta',
  realizado: 'bg-acento-suave border-acento-borda text-acento',
}

export function Etiqueta({
  children,
  tom = 'neutro',
  comPonto = false,
  className,
  title,
}: {
  children: ReactNode
  tom?: TomEtiqueta
  /** Ponto de estado à esquerda. Use em coluna de status varrida na vertical. */
  comPonto?: boolean
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-[3px]',
        'text-2xs font-semibold leading-4 tracking-[0.04em]',
        TONS[tom],
        className,
      )}
    >
      {comPonto ? (
        <span aria-hidden className="size-[5px] shrink-0 rounded-full bg-current" />
      ) : null}
      {children}
    </span>
  )
}

/**
 * Selo: marcador retangular pequeno e em caixa alta. "HOJE" (lima cheio),
 * "AMANHÃ" (âmbar), "+1 dia" (violeta), "Fixo" (neutro).
 */
export type TomSelo = 'hoje' | 'atencao' | 'violeta' | 'neutro'

const TONS_SELO: Record<TomSelo, string> = {
  hoje: 'bg-acento text-sobre-acento uppercase tracking-[0.06em]',
  atencao: 'border border-atencao-borda bg-atencao-suave text-atencao uppercase tracking-[0.06em]',
  violeta: 'border border-violeta-borda bg-violeta-suave text-previsto',
  neutro: 'border border-linha-forte bg-realce text-tinta2',
}

export function Selo({
  children,
  tom = 'neutro',
  className,
  title,
}: {
  children: ReactNode
  tom?: TomSelo
  className?: string
  title?: string
}) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-[6px] px-2 py-[3px]',
        'text-2xs font-bold leading-none',
        TONS_SELO[tom],
        className,
      )}
    >
      {children}
    </span>
  )
}

/** Contador redondo: ao lado do rótulo de aba e do nome de grupo. */
export function Contador({
  valor,
  tom = 'neutro',
  className,
}: {
  valor: number
  tom?: 'neutro' | 'acento' | 'atencao'
  className?: string
}) {
  return (
    <span
      className={cn(
        'num inline-flex h-5 min-w-5 items-center justify-center rounded-full border px-1.5',
        'text-2xs font-semibold leading-none',
        tom === 'acento' && 'border-[rgba(188,242,63,0.3)] bg-[rgba(188,242,63,0.14)] text-acento',
        tom === 'atencao' && 'border-[rgba(255,194,75,0.32)] bg-[rgba(255,194,75,0.14)] text-atencao',
        tom === 'neutro' && 'border-linha-forte bg-realce text-tinta2',
        className,
      )}
    >
      {valor}
    </span>
  )
}

/**
 * Valor monetário, sempre com algarismos tabulares. Negativo em rosa.
 *
 * A cor de um valor positivo conta SE ELE JÁ ACONTECEU (regra 2 do design):
 *  - `lucro` (ou `apurado`): lima — resultado e margem que já passaram pelo
 *    caixa.
 *  - `previsto`: violeta — resultado e margem ainda orçados.
 *  - nenhum dos dois: neutro. Receita, custo, previsto e pago são componentes
 *    da conta, não conclusão; se toda cifra brilhasse, o prejuízo deixaria de
 *    saltar.
 */
export function Valor({
  centavos,
  className,
  destacado = false,
  semSimbolo = false,
  lucro = false,
  previsto = false,
}: {
  centavos: Centavos | null | undefined
  className?: string
  destacado?: boolean
  semSimbolo?: boolean
  /** Este número é um resultado JÁ APURADO? Positivo fica lima. */
  lucro?: boolean
  /** Este número é um resultado AINDA ORÇADO? Positivo fica violeta. */
  previsto?: boolean
}) {
  const negativo = typeof centavos === 'number' && centavos < 0
  const positivo = typeof centavos === 'number' && centavos > 0
  const texto = formatarBRL(centavos)
  return (
    <span
      className={cn(
        'num whitespace-nowrap',
        negativo && 'valor-negativo',
        positivo && previsto && 'valor-previsto',
        positivo && lucro && !previsto && 'valor-positivo',
        destacado && 'font-semibold',
        centavos == null && 'text-tinta3',
        className,
      )}
    >
      {semSimbolo ? texto.replace(/^-?R\$\s*/, negativo ? '−' : '') : texto.replace(/^-/, '−')}
    </span>
  )
}

/** Percentual com uma casa ("38,7%"), como nas tabelas do design. */
export function Percentual({
  bps,
  className,
  casas = 1,
  lucro = false,
  previsto = false,
}: {
  bps: Bps | null | undefined
  className?: string
  casas?: number
  lucro?: boolean
  previsto?: boolean
}) {
  const negativo = typeof bps === 'number' && bps < 0
  const positivo = typeof bps === 'number' && bps > 0
  return (
    <span
      className={cn(
        'num whitespace-nowrap',
        negativo && 'valor-negativo',
        positivo && previsto && 'valor-previsto',
        positivo && lucro && !previsto && 'valor-positivo',
        className,
      )}
    >
      {formatarPercentual(bps, casas).replace(/^-/, '−')}
    </span>
  )
}

/**
 * Tela vazia. É convite para agir, não aviso de ausência: ícone num quadrado,
 * título curto, uma frase e a ação (design system, seção 09).
 */
export function Vazio({
  titulo,
  descricao,
  acao,
  icone,
  className,
}: {
  titulo: string
  descricao?: ReactNode
  acao?: ReactNode
  icone?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-6 py-14 text-center', className)}>
      {icone ? (
        <span className="mb-2 grid size-14 place-items-center rounded-[var(--raio-medio)] border border-linha-forte bg-realce text-tinta3 [&>svg]:size-6">
          {icone}
        </span>
      ) : null}
      <p className="text-md font-semibold text-tinta-forte">{titulo}</p>
      {descricao ? (
        <p className="max-w-sm text-xs leading-relaxed text-tinta3">{descricao}</p>
      ) : null}
      {acao ? <div className="mt-2">{acao}</div> : null}
    </div>
  )
}

/**
 * Esqueleto. Usado UMA vez por tela, na primeira busca de um dado ainda não
 * carregado. Em qualquer outra interação, esqueleto é bug (seção 7).
 */
export function Esqueleto({
  className,
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      className={cn('animate-pulse rounded-[var(--raio-pequeno)] bg-realce', className)}
      style={style}
      aria-hidden
    />
  )
}

/** Rótulo de métrica: caixa alta pequena, o "RESULTADO DO MÊS" do design. */
export function RotuloMetrica({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <span className={cn('rotulo', className)}>{children}</span>
}

/** Separador entre itens de uma linha densa. */
export function Ponto() {
  return <span className="select-none text-tinta4">·</span>
}

/**
 * Barra de progresso em gel: trilho em poço e preenchimento lima (apurado) ou
 * violeta (orçado). Largura estática em porcentagem — sem transição, então não
 * há `width` animado em lista; e porcentagem preserva as pontas redondas, que
 * uma escala achataria.
 */
export function Barra({
  fracao,
  tom = 'lima',
  className,
  altura = 'md',
}: {
  /** 0 a 1. */
  fracao: number
  tom?: 'lima' | 'violeta'
  className?: string
  altura?: 'sm' | 'md'
}) {
  const f = Math.max(0, Math.min(1, Number.isFinite(fracao) ? fracao : 0))
  return (
    <span
      className={cn(
        'trilho block overflow-hidden rounded-full',
        altura === 'md' ? 'h-[9px]' : 'h-1.5',
        className,
      )}
    >
      <span
        className={cn(
          'block h-full rounded-full',
          tom === 'lima' ? 'preenchimento-lima' : 'preenchimento-violeta',
        )}
        style={{ width: `${f * 100}%` }}
      />
    </span>
  )
}
