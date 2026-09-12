'use client'

import { Slot, Slottable } from '@radix-ui/react-slot'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { Tecla } from './atalho'

/**
 * Botão. O texto diz o que faz: "Salvar evento", nunca "Confirmar".
 *
 * `tecla` acopla a legenda do atalho ao próprio botão — quem usa o sistema todo
 * dia aprende o teclado sem precisar procurar documentação. A tecla é só a
 * legenda; quem escuta o teclado é o `useAtalho` de quem renderiza o botão.
 *
 * `carregando` mostra estado no próprio botão em vez de spinner de tela. A
 * regra de aceite da seção 9 proíbe indicador de carregamento em interação
 * local — este aqui é para a ação que realmente vai ao servidor, e ainda assim
 * mantém o botão no lugar, sem deslocar o layout.
 */
export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo'
export type TamanhoBotao = 'md' | 'sm' | 'icone' | 'icone-sm'

const VARIANTES: Record<VarianteBotao, string> = {
  // Verde elétrico com tinta escura: 14:1 de contraste. Verde com texto branco
  // seria ilegível, por isso a tinta do botão primário é quase-preta.
  primario: cn(
    'bg-acento text-sobre-acento border border-transparent font-semibold',
    'hover:brightness-[1.08] active:brightness-95',
  ),
  secundario: cn(
    'bg-elevado text-tinta border border-linha-forte',
    'hover:bg-realce hover:border-linha-forte active:bg-afundado',
  ),
  fantasma: cn(
    'bg-transparent text-tinta2 border border-transparent',
    'hover:bg-realce hover:text-tinta active:bg-afundado',
  ),
  perigo: cn(
    'bg-transparent text-critico border border-critico/35',
    'hover:bg-critico-suave hover:border-critico/60 active:brightness-95',
  ),
}

const TAMANHOS: Record<TamanhoBotao, string> = {
  md: 'h-9 px-3.5 text-sm gap-2',
  sm: 'h-8 px-3 text-sm gap-1.5',
  icone: 'h-9 w-9 justify-center',
  'icone-sm': 'h-8 w-8 justify-center',
}

export interface PropsBotao extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: VarianteBotao
  tamanho?: TamanhoBotao
  carregando?: boolean
  /** Legenda do atalho, exibida dentro do botão. Ex.: "N". */
  tecla?: string
  /** Renderiza o filho no lugar do <button> — para <Link> com cara de botão. */
  comoFilho?: boolean
  children?: ReactNode
}

export const Botao = forwardRef<HTMLButtonElement, PropsBotao>(function Botao(
  {
    variante = 'secundario',
    tamanho = 'md',
    carregando = false,
    comoFilho = false,
    tecla,
    className,
    children,
    disabled,
    ...resto
  },
  ref,
) {
  const Componente = comoFilho ? Slot : 'button'
  return (
    <Componente
      ref={ref}
      disabled={disabled || carregando}
      data-carregando={carregando || undefined}
      className={cn(
        'group/botao relative inline-flex select-none items-center whitespace-nowrap',
        'rounded-[var(--raio)] font-medium',
        // transform-only: nunca dispara layout, então é barato mesmo em lista.
        'transition-[background-color,border-color,color,filter,transform]',
        'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
        'active:scale-[0.985]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
        'disabled:pointer-events-none disabled:opacity-40 disabled:active:scale-100',
        VARIANTES[variante],
        TAMANHOS[tamanho],
        className,
      )}
      {...resto}
    >
      {carregando ? <Girando /> : null}
      {/*
        `Slottable` marca qual destes filhos é o elemento que o Slot deve
        assumir quando `comoFilho` está ligado. Sem ele o Slot recebe três
        filhos — o girador, o conteúdo e a legenda da tecla, mesmo que dois
        sejam null — e quebra em tempo de execução com "Expected a single React
        element child". Fora do modo Slot, `Slottable` só devolve os filhos.
      */}
      <Slottable>{children}</Slottable>
      {tecla && !carregando ? (
        <Tecla
          tom={variante === 'primario' ? 'sobre-acento' : 'neutro'}
          className="-mr-0.5 ml-0.5"
        >
          {tecla}
        </Tecla>
      ) : null}
    </Componente>
  )
})

function Girando() {
  return (
    <svg
      className="size-3.5 shrink-0 animate-spin"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
