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
 * regra de aceite da seção 7 do CLAUDE.md proíbe indicador de carregamento em
 * interação local — este aqui é para a ação que realmente vai ao servidor, e
 * ainda assim mantém o botão no lugar, sem deslocar o layout.
 *
 * As variantes são as do design system (Componentes, seção 01):
 *
 * - primario: GEL LIMA. A ação principal — uma por tela, sempre.
 * - secundario: VIDRO FINO. Toda outra ação com moldura.
 * - fantasma: só texto, ganha um véu no hover. Ação terciária.
 * - perigo: rosa suave em repouso e preenchimento cheio no hover.
 * - link: texto lima sem moldura, como "Ver todos os eventos →".
 */
export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo' | 'link'
export type TamanhoBotao = 'md' | 'sm' | 'xs' | 'icone' | 'icone-sm'

const VARIANTES: Record<VarianteBotao, string> = {
  primario: 'gel-lima',
  secundario: cn(
    'vidro-fino text-tinta',
    'hover:[background:var(--vidro-fino-fundo-hover)] hover:text-tinta-forte',
  ),
  fantasma: cn(
    'bg-transparent text-tinta2 border border-transparent',
    'hover:bg-white/[0.06] hover:text-tinta-forte active:bg-white/[0.03]',
  ),
  perigo: cn(
    'bg-critico-suave text-critico border border-critico-borda',
    'hover:bg-critico-forte hover:border-critico-forte hover:text-white',
  ),
  link: 'bg-transparent border border-transparent text-acento hover:brightness-110',
}

const TAMANHOS: Record<TamanhoBotao, string> = {
  md: 'h-11 px-5 text-sm gap-2',
  sm: 'h-9.5 px-3.5 text-sm gap-2',
  xs: 'h-8 px-3 text-xs gap-1.5',
  icone: 'h-10 w-10',
  'icone-sm': 'h-8 w-8',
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
        'group/botao relative inline-flex select-none items-center justify-center whitespace-nowrap',
        'rounded-[var(--raio)] font-semibold tracking-[-0.005em]',
        'transition-[background-color,border-color,color,filter,transform,box-shadow]',
        'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
        'active:scale-[0.985]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
        'disabled:pointer-events-none disabled:opacity-45 disabled:active:scale-100',
        VARIANTES[variante],
        TAMANHOS[tamanho],
        variante === 'link' && 'px-1',
        tecla && tamanho === 'md' && 'pr-3',
        className,
      )}
      /*
       * `button` por padrão, e não o `submit` do HTML. Botão sem type dentro de
       * <form> envia o formulário: o "Cadastrar local" do formulário do evento
       * tentava salvar a festa sem nome (422) antes de abrir o cadastro. Quem
       * envia formulário diz `type="submit"`, e todos os de hoje já dizem.
       */
      {...(comoFilho ? {} : { type: 'button' as const })}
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
        <Tecla tom={variante === 'primario' ? 'sobre-acento' : 'neutro'} className="ml-0.5">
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
