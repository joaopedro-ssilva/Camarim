'use client'

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { centavosDeTexto, formatarValor, textoDeCentavos } from '@/lib/money'

/**
 * Células da grade editável.
 *
 * Decisão que sustenta tudo: cada célula é um <input> DE VERDADE o tempo todo,
 * estilizado para parecer texto até receber foco. Não há troca entre "modo
 * leitura" e "modo edição".
 *
 * Isso resolve de graça o comportamento obrigatório da seção 8:
 *  - Tab vai para a próxima célula: é a ordem de foco nativa do navegador
 *  - navegação por teclado completa: requisito de acessibilidade da seção 9
 *  - nada remonta ao focar, então não existe o piscar clássico de grade que
 *    troca <span> por <input>
 *
 * Enter e Esc são tratados aqui: Enter grava e desce uma linha, Esc devolve o
 * valor anterior e sai. O deslocamento para baixo usa os atributos data-linha e
 * data-coluna, que toda célula carrega.
 */

interface Coordenada {
  linha: number
  coluna: string
}

/** Move o foco para a mesma coluna da linha seguinte, se ela existir. */
function focarProximaLinha(atual: Coordenada) {
  const alvo = document.querySelector<HTMLElement>(
    `[data-linha="${atual.linha + 1}"][data-coluna="${atual.coluna}"]`,
  )
  if (alvo) {
    alvo.focus()
    if (alvo instanceof HTMLInputElement) alvo.select()
  } else {
    // Última linha: tira o foco em vez de prender o usuário na célula.
    ;(document.activeElement as HTMLElement | null)?.blur()
  }
}

const CLASSE_CELULA = cn(
  // `celula-da-grade`: a marca que o modo compacto usa (globals.css).
  'celula-da-grade w-full rounded-[8px] bg-transparent px-2.5 py-2 text-sm text-tinta outline-none',
  'border border-transparent transition-[border-color,background-color] duration-[var(--dur-1)]',
  'hover:border-linha-forte',
  'focus:border-[rgba(188,242,63,0.5)] focus:bg-afundado focus:shadow-[0_0_0_2px_rgba(188,242,63,0.12)]',
  'disabled:cursor-default disabled:text-tinta2 disabled:hover:border-transparent',
)

interface PropsBase extends Coordenada {
  desabilitada?: boolean
  titulo?: string
  className?: string
  /**
   * Nome acessível da célula: coluna + qual linha. Ex.: "Previsto de cachê
   * headliner".
   *
   * Numa grade, o cabeçalho da coluna não chega ao leitor de tela quando o foco
   * entra num `<input>` solto — quem navega por teclado ouvia "caixa de edição"
   * trinta vezes seguidas, sem saber em que coluna estava. Sem isto a seção 9
   * ("navegação por teclado completa nas grades") fica só meio cumprida: as
   * teclas funcionam, mas às cegas.
   *
   * Cai em `coluna` quando não informado — melhor a chave técnica que nada.
   */
  rotulo?: string
}

export function CelulaTexto({
  valor,
  aoGravar,
  linha,
  coluna,
  desabilitada,
  rotulo,
  placeholder,
  className,
}: PropsBase & {
  valor: string
  aoGravar: (valor: string) => void
  placeholder?: string
}) {
  const [rascunho, setRascunho] = useState(valor)
  const gravado = useRef(valor)

  // O valor pode mudar por fora (reversão de mutação otimista, revalidação).
  useEffect(() => {
    if (valor !== gravado.current) {
      gravado.current = valor
      setRascunho(valor)
    }
  }, [valor])

  function confirmar() {
    const limpo = rascunho.trim()
    if (limpo === gravado.current) return
    gravado.current = limpo
    aoGravar(limpo)
  }

  function cancelar() {
    setRascunho(gravado.current)
  }

  return (
    <input
      data-linha={linha}
      data-coluna={coluna}
      aria-label={rotulo ?? coluna}
      value={rascunho}
      disabled={desabilitada}
      placeholder={placeholder}
      onChange={(evento) => setRascunho(evento.target.value)}
      onBlur={confirmar}
      onKeyDown={(evento) => aoTeclar(evento, { linha, coluna }, confirmar, cancelar)}
      className={cn(CLASSE_CELULA, className)}
    />
  )
}

/**
 * Célula de dinheiro.
 *
 * Guarda centavos inteiros, exibe formatado quando fora de foco e cru quando
 * dentro — digitar sobre "1.234,56" com separador de milhar no meio é hostil.
 * `null` é "não preenchido", que a especificação distingue de zero.
 */
export function CelulaValor({
  centavos,
  aoGravar,
  linha,
  coluna,
  desabilitada,
  rotulo,
  permiteVazio = false,
  placeholder = '—',
  className,
}: PropsBase & {
  centavos: number | null
  aoGravar: (centavos: number | null) => void
  /** true = limpar o campo devolve null (não preenchido) em vez de zero. */
  permiteVazio?: boolean
  placeholder?: string
}) {
  const [rascunho, setRascunho] = useState(() => textoDeCentavos(centavos))
  const [focada, setFocada] = useState(false)
  const gravado = useRef(centavos)

  useEffect(() => {
    if (centavos !== gravado.current) {
      gravado.current = centavos
      setRascunho(textoDeCentavos(centavos))
    }
  }, [centavos])

  function confirmar() {
    setFocada(false)
    const lido = centavosDeTexto(rascunho)
    const novo = lido === null ? (permiteVazio ? null : 0) : lido
    if (novo === gravado.current) {
      setRascunho(textoDeCentavos(gravado.current))
      return
    }
    gravado.current = novo
    setRascunho(textoDeCentavos(novo))
    aoGravar(novo)
  }

  function cancelar() {
    setRascunho(textoDeCentavos(gravado.current))
    setFocada(false)
  }

  const exibicao = focada
    ? rascunho
    : gravado.current === null
      ? ''
      : formatarValor(gravado.current)

  return (
    <input
      data-linha={linha}
      data-coluna={coluna}
      aria-label={rotulo ?? coluna}
      inputMode="decimal"
      autoComplete="off"
      value={exibicao}
      disabled={desabilitada}
      placeholder={placeholder}
      onFocus={(evento) => {
        setFocada(true)
        setRascunho(textoDeCentavos(gravado.current))
        // Seleciona tudo: quem entra numa célula de valor quase sempre vai
        // substituir o número, não editar um dígito no meio.
        requestAnimationFrame(() => evento.target.select())
      }}
      onChange={(evento) => setRascunho(evento.target.value)}
      onBlur={confirmar}
      onKeyDown={(evento) => aoTeclar(evento, { linha, coluna }, confirmar, cancelar)}
      className={cn(CLASSE_CELULA, 'num text-right tabular-nums', className)}
    />
  )
}

/** Célula de dia civil ('AAAA-MM-DD'). Usa o seletor nativo do navegador. */
export function CelulaData({
  valor,
  aoGravar,
  linha,
  coluna,
  desabilitada,
  rotulo,
  className,
}: PropsBase & {
  valor: string | null
  aoGravar: (valor: string | null) => void
}) {
  const gravado = useRef(valor)

  useEffect(() => {
    gravado.current = valor
  }, [valor])

  return (
    <input
      type="date"
      data-linha={linha}
      data-coluna={coluna}
      aria-label={rotulo ?? coluna}
      value={valor ?? ''}
      disabled={desabilitada}
      onChange={(evento) => {
        const novo = evento.target.value === '' ? null : evento.target.value
        if (novo === gravado.current) return
        gravado.current = novo
        aoGravar(novo)
      }}
      onKeyDown={(evento) =>
        aoTeclar(
          evento,
          { linha, coluna },
          () => undefined,
          () => undefined,
        )
      }
      className={cn(CLASSE_CELULA, 'num', className)}
    />
  )
}

/**
 * Célula de escolha. <select> nativo de propósito: abre instantâneo, o teclado
 * do celular já sabe lidar e a navegação por Tab não precisa de portal.
 */
export function CelulaSelecao({
  valor,
  aoGravar,
  opcoes,
  linha,
  coluna,
  desabilitada,
  rotulo,
  placeholder,
  className,
}: PropsBase & {
  valor: string | null
  aoGravar: (valor: string | null) => void
  opcoes: Array<{ valor: string; rotulo: string }>
  placeholder?: string
}) {
  return (
    <select
      data-linha={linha}
      data-coluna={coluna}
      aria-label={rotulo ?? coluna}
      value={valor ?? ''}
      disabled={desabilitada}
      onChange={(evento) => aoGravar(evento.target.value === '' ? null : evento.target.value)}
      onKeyDown={(evento) => {
        if (evento.key === 'Enter') {
          evento.preventDefault()
          focarProximaLinha({ linha, coluna })
        }
      }}
      className={cn(CLASSE_CELULA, 'cursor-pointer appearance-none', className)}
    >
      {placeholder ? <option value="">{placeholder}</option> : null}
      {opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor}>
          {opcao.rotulo}
        </option>
      ))}
    </select>
  )
}

/** Célula que só mostra valor calculado. Focável, para o Tab não pular buracos. */
export function CelulaCalculada({
  children,
  linha,
  coluna,
  titulo,
  rotulo,
  className,
}: PropsBase & { children: ReactNode }) {
  return (
    <div
      data-linha={linha}
      data-coluna={coluna}
      aria-label={rotulo ?? coluna}
      tabIndex={0}
      title={titulo}
      className={cn(
        'num rounded-[8px] px-2.5 py-2 text-right text-sm text-tinta2 outline-none',
        'border border-transparent focus:border-[rgba(188,242,63,0.5)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

function aoTeclar(
  evento: KeyboardEvent<HTMLElement>,
  coordenada: Coordenada,
  confirmar: () => void,
  cancelar: () => void,
) {
  if (evento.key === 'Enter') {
    evento.preventDefault()
    confirmar()
    focarProximaLinha(coordenada)
    return
  }
  if (evento.key === 'Escape') {
    evento.preventDefault()
    cancelar()
    ;(evento.currentTarget as HTMLElement).blur()
  }
}
