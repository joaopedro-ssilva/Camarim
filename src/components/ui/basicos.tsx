'use client'

import type { CSSProperties, ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { Ponto as PontoDeEstado } from './icones'
import { formatarBRL, formatarPercentual, type Bps, type Centavos } from '@/lib/money'

/**
 * Peças pequenas e muito repetidas. Ficam juntas de propósito: um arquivo por
 * componente de dez linhas só espalha import.
 */

/**
 * Superfície. Não é "card": não tem sombra, não tem raio grande e não é usada
 * para agrupar qualquer coisa. Separa bloco de conteúdo, e só.
 */
export function Painel({
  children,
  className,
  titulo,
  acao,
}: {
  children: ReactNode
  className?: string
  titulo?: string
  acao?: ReactNode
}) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado',
        className,
      )}
    >
      {titulo || acao ? (
        <header className="flex items-center justify-between gap-3 border-b border-linha px-4 py-2.5">
          {titulo ? <h2 className="text-sm font-medium text-tinta">{titulo}</h2> : <span />}
          {acao}
        </header>
      ) : null}
      {children}
    </section>
  )
}

/**
 * Etiqueta de status.
 *
 * O ponto colorido à esquerda é o que permite varrer uma coluna de status sem
 * ler palavra por palavra — a cor chega antes do texto. A borda fica neutra de
 * propósito: se ponto E borda E texto forem coloridos, a etiqueta vira um
 * bloco de cor e volta a competir com o número da linha.
 */
export type TomEtiqueta = 'neutro' | 'atencao' | 'negativo' | 'acento' | 'apagado' | 'pronto'

const TONS: Record<TomEtiqueta, string> = {
  neutro: 'border-linha-forte text-tinta2',
  atencao: 'border-atencao/40 text-atencao',
  negativo: 'border-critico/40 text-critico',
  acento: 'border-acento/40 text-acento',
  apagado: 'border-linha text-tinta3',
  pronto: 'border-pronto/40 text-pronto',
}

export function Etiqueta({
  children,
  tom = 'neutro',
  comPonto = false,
  className,
}: {
  children: ReactNode
  tom?: TomEtiqueta
  /** Ponto de estado à esquerda. Use em coluna de status varrida na vertical. */
  comPonto?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap border px-2',
        'rounded-full py-[3px] text-2xs font-medium leading-none',
        comPonto ? PONTUADOS[tom] : TONS[tom],
        className,
      )}
    >
      {comPonto ? <PontoDeEstado className={CORES_DE_PONTO[tom]} /> : null}
      {children}
    </span>
  )
}

/** Com ponto, a moldura fica neutra e só o ponto carrega a cor. */
const PONTUADOS: Record<TomEtiqueta, string> = {
  neutro: 'border-linha-forte text-tinta2',
  atencao: 'border-linha-forte text-tinta2',
  negativo: 'border-critico/40 text-critico',
  acento: 'border-linha-forte text-tinta',
  apagado: 'border-linha text-tinta3',
  pronto: 'border-linha-forte text-tinta2',
}

const CORES_DE_PONTO: Record<TomEtiqueta, string> = {
  neutro: 'text-tinta3',
  atencao: 'text-atencao',
  negativo: 'text-critico',
  acento: 'text-acento',
  apagado: 'text-tinta3',
  pronto: 'text-pronto',
}

/**
 * Valor monetário. Negativo em vermelho. Positivo neutro por padrão, e verde só
 * quando `lucro` é pedido. Sempre com tabular figures.
 */
export function Valor({
  centavos,
  className,
  destacado = false,
  semSimbolo = false,
  lucro = false,
}: {
  centavos: Centavos | null | undefined
  className?: string
  destacado?: boolean
  semSimbolo?: boolean
  /**
   * Este número É um lucro? Então positivo fica verde.
   *
   * É opt-in, e isso é o ponto. Verde automático em todo valor positivo faria
   * uma linha de sete cifras brilhar inteira e o vermelho do prejuízo deixaria
   * de saltar — que era o motivo da regra antiga proibir verde em dinheiro.
   * Ligue em RESULTADO e MARGEM, que são conclusão; deixe desligado em receita,
   * custo, previsto e pago, que são componentes da conta.
   */
  lucro?: boolean
}) {
  const negativo = typeof centavos === 'number' && centavos < 0
  const positivo = lucro && typeof centavos === 'number' && centavos > 0
  const texto = formatarBRL(centavos)
  return (
    <span
      className={cn(
        'num whitespace-nowrap',
        negativo && 'valor-negativo',
        positivo && 'valor-positivo',
        destacado && 'font-semibold',
        centavos == null && 'text-tinta3',
        className,
      )}
    >
      {semSimbolo ? texto.replace(/^R\$\s*/, '') : texto}
    </span>
  )
}

export function Percentual({
  bps,
  className,
}: {
  bps: Bps | null | undefined
  className?: string
}) {
  const negativo = typeof bps === 'number' && bps < 0
  return (
    <span className={cn('num whitespace-nowrap', negativo && 'valor-negativo', className)}>
      {formatarPercentual(bps)}
    </span>
  )
}

/**
 * Tela vazia. É convite para agir, não aviso de ausência (seção 10).
 * Por isso a ação é obrigatória sempre que existir uma.
 */
export function Vazio({
  titulo,
  descricao,
  acao,
  className,
}: {
  titulo: string
  descricao?: string
  acao?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-6 py-14 text-center', className)}>
      <p className="text-sm font-medium text-tinta">{titulo}</p>
      {descricao ? (
        <p className="max-w-sm text-sm leading-relaxed text-tinta3">{descricao}</p>
      ) : null}
      {acao}
    </div>
  )
}

/**
 * Esqueleto. Usado UMA vez por tela, na primeira busca de um dado ainda não
 * carregado. Em qualquer outra interação, esqueleto é bug (seção 9).
 */
export function Esqueleto({
  className,
  style,
}: {
  className?: string
  /** Para altura variável — barra de gráfico, por exemplo, que não tem classe. */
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

/**
 * Rótulo de métrica. Caixa de frase: caixa alta fica reservada a rótulo
 * estrutural pequeno — grupo da barra lateral e cabeçalho de coluna. Ver a
 * seção 8 do CLAUDE.md, que substitui a regra de caixa da especificação.
 */
export function RotuloMetrica({ children }: { children: ReactNode }) {
  return <span className="text-xs text-tinta3">{children}</span>
}

/** Separador vertical entre itens de uma linha densa. */
export function Ponto() {
  return <span className="select-none text-tinta3">·</span>
}
