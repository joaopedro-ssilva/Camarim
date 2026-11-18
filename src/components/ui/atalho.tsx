'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cn } from '@/lib/ui'

/**
 * Atalhos de teclado.
 *
 * Ferramenta de trabalho aberta vinte vezes por dia ganha muito com teclado, e
 * quase nada com mais um botão. Aqui os atalhos são poucos e só nas ações que
 * o usuário repete: criar evento, ir para eventos, ir para o início.
 *
 * Duas coisas que separam isto de um addEventListener solto:
 *
 * 1. REGISTRO CENTRAL. Cada atalho se inscreve num contexto, então a lista de
 *    "?" é gerada a partir do que existe de verdade na tela. Documentação que
 *    não pode ficar desatualizada, porque ninguém a escreve à mão.
 *
 * 2. NUNCA DISPARA ENQUANTO SE DIGITA. Numa tela cheia de célula editável,
 *    um atalho de letra única que roubasse a tecla dentro de um input seria
 *    pior que não existir.
 */

export interface AtalhoRegistrado {
  tecla: string
  descricao: string
  grupo: string
}

type Registrar = (atalho: AtalhoRegistrado) => () => void

/**
 * DOIS contextos, e isto não é preciosismo.
 *
 * A função de registrar é estável para sempre; a lista dos registrados muda a
 * cada atalho que entra ou sai. Num contexto só, o valor mudava junto com a
 * lista — e como o efeito de registro de cada `useAtalho` depende do contexto,
 * cada registro invalidava todos os outros, que se removiam e se registravam de
 * novo, mudando a lista outra vez. Laço infinito: "Maximum update depth
 * exceeded" em toda tela, queimando CPU em segundo plano para sempre.
 *
 * Separados, quem registra depende só da função estável e o efeito roda uma vez.
 * A lista é consumida apenas pelo painel de "?", que pode re-renderizar à
 * vontade porque não registra nada.
 */
const ContextoDeRegistro = createContext<Registrar | null>(null)
const ContextoDaLista = createContext<AtalhoRegistrado[]>([])

export function ProvedorDeAtalhos({ children }: { children: ReactNode }) {
  const [registrados, setRegistrados] = useState<AtalhoRegistrado[]>([])

  const registrar = useCallback<Registrar>((atalho) => {
    setRegistrados((atuais) => [...atuais, atalho])
    return () => {
      setRegistrados((atuais) => {
        const posicao = atuais.findIndex(
          (item) => item.tecla === atalho.tecla && item.descricao === atalho.descricao,
        )
        if (posicao === -1) return atuais
        return [...atuais.slice(0, posicao), ...atuais.slice(posicao + 1)]
      })
    }
  }, [])

  return (
    <ContextoDeRegistro.Provider value={registrar}>
      <ContextoDaLista.Provider value={registrados}>{children}</ContextoDaLista.Provider>
    </ContextoDeRegistro.Provider>
  )
}

export function useAtalhosRegistrados(): AtalhoRegistrado[] {
  return useContext(ContextoDaLista)
}

/**
 * Campos onde a tecla pertence a quem está digitando, não à aplicação — e
 * qualquer coisa dentro de um diálogo aberto. Atalho é da TELA: com um modal na
 * frente, o "E" num botão do formulário levaria a tela de trás para Eventos, e
 * com as perguntas iniciais (que não se fecham) a pessoa sairia por baixo delas.
 */
function estaDigitando(alvo: EventTarget | null): boolean {
  /*
   * Pelo DOCUMENTO, e não pelo alvo: clicar no fundo escurecido tira o foco do
   * diálogo e o leva ao <body>, e aí o alvo da tecla já não está dentro dele.
   * Medido assim nas perguntas iniciais: Esc, clique fora, "E" — e a tela de
   * trás ia para Eventos.
   */
  if (document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]')) {
    return true
  }
  if (!(alvo instanceof HTMLElement)) return false
  if (alvo.isContentEditable) return true
  const marca = alvo.tagName
  return marca === 'INPUT' || marca === 'TEXTAREA' || marca === 'SELECT'
}

interface OpcoesDeAtalho {
  descricao: string
  grupo?: string
  ativo?: boolean
}

/**
 * "mod+k" = Ctrl+K no Windows e no Linux, ⌘K no Mac. Atalho com modificador
 * vale DIGITANDO e com diálogo aberto — é o caso da paleta de comandos, que se
 * abre de qualquer lugar. Letra sozinha continua sem disparar em campo de texto.
 */
function comModificador(tecla: string): string | null {
  return tecla.startsWith('mod+') ? tecla.slice(4) : null
}

/** Como a tecla aparece no painel do "?" e dentro de botão. */
export function rotuloDaTecla(tecla: string): string {
  const base = comModificador(tecla)
  if (base === null) return tecla === '?' || tecla === '/' ? tecla : tecla.toUpperCase()
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  return `${mac ? '⌘' : 'Ctrl '}${base.toUpperCase()}`
}

/**
 * Liga uma tecla a uma ação e registra o atalho para o painel de ajuda.
 *
 *   useAtalho('n', () => setAberto(true), { descricao: 'Criar evento' })
 *
 * A ação fica numa ref para o efeito não reassinar o listener a cada render —
 * numa tela que recalcula totais a cada tecla digitada, isso importa.
 */
export function useAtalho(
  tecla: string,
  acao: () => void,
  { descricao, grupo = 'nesta tela', ativo = true }: OpcoesDeAtalho,
): void {
  const registrar = useContext(ContextoDeRegistro)
  const acaoRef = useRef(acao)
  acaoRef.current = acao

  useEffect(() => {
    if (!ativo || !registrar) return
    return registrar({ tecla, descricao, grupo })
  }, [ativo, registrar, tecla, descricao, grupo])

  useEffect(() => {
    if (!ativo) return

    const base = comModificador(tecla)

    function aoTeclar(evento: KeyboardEvent) {
      if (evento.defaultPrevented) return
      if (base !== null) {
        if (!(evento.ctrlKey || evento.metaKey) || evento.altKey) return
        if (evento.key.toLowerCase() !== base.toLowerCase()) return
      } else {
        if (evento.metaKey || evento.ctrlKey || evento.altKey) return
        if (estaDigitando(evento.target)) return
        if (evento.key.toLowerCase() !== tecla.toLowerCase()) return
      }

      evento.preventDefault()
      acaoRef.current()
    }

    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [tecla, ativo])
}

/**
 * Tecla desenhada como tecla. Não é rótulo em caixa alta — é a legenda física
 * de uma tecla do teclado, que é o único lugar onde a caixa alta informa.
 */
export function Tecla({
  children,
  className,
  tom = 'neutro',
}: {
  children: ReactNode
  className?: string
  tom?: 'neutro' | 'sobre-acento'
}) {
  return (
    <kbd
      aria-hidden
      className={cn(
        'inline-flex h-[22px] min-w-[22px] select-none items-center justify-center',
        'rounded-[7px] px-1.5 text-2xs font-bold leading-none',
        tom === 'sobre-acento'
          ? 'bg-white/40 text-[var(--sobre-acento)] shadow-[inset_0_1px_0_rgba(255,255,255,0.7),inset_0_0_0_1px_rgba(7,6,11,0.12)]'
          : 'border border-linha-forte bg-afundado text-tinta2',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
