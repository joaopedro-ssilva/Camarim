'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Marca } from '@/components/layout/marca'
import { Botao } from '@/components/ui/botao'
import { Tecla, useAtalho } from '@/components/ui/atalho'
import { Menu, IconeReticencias } from '@/components/ui/menu'
import {
  IconeCalendario,
  IconeCasa,
  IconeComparativo,
  IconeEngrenagem,
  IconeEtiqueta,
  IconeLocal,
  IconeMegafone,
  IconeMensal,
  IconePessoas,
} from '@/components/ui/icones'
import { useTema } from '@/components/providers/tema'
import { signOut } from '@/lib/auth-client'
import { ROTULO_PAPEL } from '@/lib/papeis'
import type { ContextoOrg } from '@/lib/tenant'
import { cn, iniciais } from '@/lib/ui'

/**
 * Casca da aplicação: barra lateral em categorias no desktop, barra inferior no
 * celular.
 *
 * A navegação é agrupada por natureza do trabalho — o que se opera todo dia, o
 * que se cadastra uma vez, e o que se configura quase nunca. Antes, "cadastros"
 * era um item só e chegar em categorias custava dois cliques; agora custa um.
 *
 * A barra é larga o bastante para o nome de uma produtora caber sem cortar, e o
 * espaço vertical é distribuído em três faixas de peso decrescente: a conta em
 * cima, a navegação no meio, quem está logado embaixo.
 *
 * Só entra aqui rota que existe. Item desabilitado de fase futura é navegação
 * morta, que é pior que navegação curta.
 */
interface Destino {
  href: string
  rotulo: string
  Icone: (props: { className?: string }) => ReactNode
  /** Prefixo para marcar como ativo em subrotas. */
  prefixo?: string
  tecla?: string
}

interface Grupo {
  titulo: string
  destinos: Destino[]
}

const GRUPOS: Grupo[] = [
  {
    titulo: 'Operação',
    destinos: [
      { href: '/dashboard', rotulo: 'Início', Icone: IconeCasa, tecla: 'I' },
      { href: '/eventos', rotulo: 'Eventos', Icone: IconeCalendario, tecla: 'E' },
      { href: '/comparativo', rotulo: 'Comparativo', Icone: IconeComparativo, tecla: 'C' },
      { href: '/mensal', rotulo: 'Mensal', Icone: IconeMensal, tecla: 'M' },
    ],
  },
  {
    titulo: 'Cadastros',
    destinos: [
      { href: '/cadastros/pessoas', rotulo: 'Pessoas', Icone: IconePessoas },
      { href: '/cadastros/categorias', rotulo: 'Categorias', Icone: IconeEtiqueta },
      { href: '/cadastros/locais', rotulo: 'Locais', Icone: IconeLocal },
      { href: '/cadastros/canais', rotulo: 'Canais', Icone: IconeMegafone },
    ],
  },
  {
    titulo: 'Organização',
    destinos: [{ href: '/configuracoes', rotulo: 'Configurações', Icone: IconeEngrenagem }],
  },
]

/** Barra inferior no celular: os três destinos mais usados. */
const NO_CELULAR: Destino[] = [
  { href: '/dashboard', rotulo: 'Início', Icone: IconeCasa },
  { href: '/eventos', rotulo: 'Eventos', Icone: IconeCalendario },
  { href: '/cadastros/pessoas', rotulo: 'Cadastros', Icone: IconePessoas, prefixo: '/cadastros' },
]

function estaAtivo(caminho: string, destino: Destino): boolean {
  const prefixo = destino.prefixo ?? destino.href
  return caminho === prefixo || caminho.startsWith(`${prefixo}/`)
}

export function Casca({ contexto, children }: { contexto: ContextoOrg; children: ReactNode }) {
  const caminho = usePathname()
  const router = useRouter()

  useAtalho('i', () => router.push('/dashboard'), {
    descricao: 'Ir para o início',
    grupo: 'navegação',
  })
  useAtalho('e', () => router.push('/eventos'), {
    descricao: 'Ir para eventos',
    grupo: 'navegação',
  })
  useAtalho('c', () => router.push('/comparativo'), {
    descricao: 'Ir para o comparativo',
    grupo: 'navegação',
  })
  useAtalho('m', () => router.push('/mensal'), {
    descricao: 'Ir para o mensal',
    grupo: 'navegação',
  })

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/*
        Salto para o conteúdo. Invisível até receber foco.

        A barra lateral tem onze destinos: sem isto, quem navega por teclado
        atravessa os onze em TODA página antes de chegar no que veio ler. É o
        primeiro elemento focável do documento de propósito.
      */}
      <a
        href="#conteudo"
        className={cn(
          'sr-only z-50 rounded-[var(--raio)] bg-acento px-3 py-2 text-sm font-medium',
          'text-sobre-acento',
          'focus:not-sr-only focus:absolute focus:left-3 focus:top-3',
        )}
      >
        Pular para o conteúdo
      </a>

      {/* `w-65` = 16.25rem = os mesmos 260px de antes, mas em rem: acompanha o
          multiplicador de 110% da raiz. Em px, o texto cresceria dentro de uma
          coluna parada e a barra ficaria apertada. */}
      {/*
        `sticky top-0 h-dvh` é o que impede a barra de subir junto com a página.

        Antes ela era um item de flex de altura natural: numa tela longa (grade
        de custos com 30 linhas, comparativo com 14 eventos) a barra rolava com
        o documento e a navegação simplesmente saía da vista. Em `sticky` ela
        ocupa exatamente a altura da janela e fica.

        `h-dvh`, e não `h-screen`: no celular `100vh` ignora a barra de
        endereço, então o rodapé com o nome do usuário ficava escondido atrás
        dela. `dvh` acompanha a área realmente visível.

        A nav de dentro já é `flex-1 overflow-y-auto`, então ela é que rola
        quando a lista de destinos não cabe — nunca a barra inteira. É por isso
        que a altura fixa aqui não corta nada.
      */}
      <aside
        className={cn(
          'hidden w-65 shrink-0 flex-col border-r border-linha bg-afundado md:flex',
          'md:sticky md:top-0 md:h-dvh',
        )}
      >
        <Marca className="px-3.5 pb-1 pt-4" />
        <MarcaDaOrganizacao nome={contexto.nomeOrganizacao} />
        <NavegacaoLateral caminho={caminho} />
        <RodapeDoUsuario contexto={contexto} />
      </aside>

      <header className="flex items-center justify-between gap-3 border-b border-linha bg-afundado px-3 py-2.5 md:hidden">
        <span className="flex min-w-0 items-center gap-2.5">
          <Emblema texto={contexto.nomeOrganizacao} tamanho="pequeno" />
          <span className="truncate text-sm font-semibold text-tinta">
            {contexto.nomeOrganizacao}
          </span>
        </span>
        <MenuDoUsuario contexto={contexto} />
      </header>

      <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1 pb-16 md:pb-0">
        {children}
      </main>

      {/* Barra inferior no celular: onde o polegar alcança. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-afundado md:hidden">
        {NO_CELULAR.map((destino) => (
          <Link
            key={destino.href}
            href={destino.href}
            className={cn(
              'flex-1 py-2.5 text-center text-xs transition-colors',
              'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
              estaAtivo(caminho, destino) ? 'font-medium text-acento' : 'text-tinta3',
            )}
          >
            <destino.Icone className="mx-auto mb-0.5 size-5" />
            {destino.rotulo}
          </Link>
        ))}
      </nav>
    </div>
  )
}

/**
 * Emblema da conta: a inicial da organização num quadrado com o acento.
 *
 * Não é decoração — é a âncora visual de "em qual conta eu estou", que num
 * produto multi-tenant é a primeira pergunta de quem opera mais de uma casa.
 */
function Emblema({
  texto,
  tamanho = 'normal',
}: {
  texto: string
  tamanho?: 'normal' | 'pequeno'
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid shrink-0 place-items-center rounded-[var(--raio)] font-semibold',
        'bg-acento-suave text-acento ring-1 ring-inset ring-[var(--acento-borda)]',
        tamanho === 'normal' ? 'size-9 text-base' : 'size-7 text-xs',
      )}
    >
      {iniciais(texto)}
    </span>
  )
}

function MarcaDaOrganizacao({ nome }: { nome: string }) {
  return (
    /* Sem borda em cima: a marca do produto e a da conta são um bloco só de
       cabeçalho. Duas réguas empilhadas pesariam mais que a informação. */
    <div className="flex items-center gap-2.5 border-b border-linha px-3.5 pb-4 pt-3">
      <Emblema texto={nome} />
      {/* O papel saiu daqui: ele descreve a PESSOA, não a organização, e agora
          vive ao lado do nome de quem está logado, no rodapé. */}
      <p className="min-w-0 flex-1 text-base font-semibold leading-tight text-tinta" title={nome}>
        {nome}
      </p>
    </div>
  )
}

/**
 * A régua do item ativo desliza entre os destinos.
 *
 * É um único elemento posicionado por medição, e não uma borda por item: assim
 * a transição é de `transform`, que a GPU resolve sem recalcular layout. Uma
 * borda animada por item custaria repaint da lista inteira a cada navegação.
 */
function NavegacaoLateral({ caminho }: { caminho: string }) {
  const container = useRef<HTMLDivElement | null>(null)
  const itens = useRef(new Map<string, HTMLAnchorElement>())
  const [marcador, setMarcador] = useState<{ topo: number; altura: number } | null>(null)

  useLayoutEffect(() => {
    function medir() {
      const ativo = GRUPOS.flatMap((grupo) => grupo.destinos).find((destino) =>
        estaAtivo(caminho, destino),
      )
      const elemento = ativo ? itens.current.get(ativo.href) : undefined
      if (!elemento) {
        setMarcador(null)
        return
      }
      // `offsetTop` já é relativo ao <nav>, que é o offsetParent por ser
      // `relative`. Subtrair o offsetTop do próprio container corrigiria duas
      // vezes e jogava a régua para o topo.
      setMarcador({ topo: elemento.offsetTop, altura: elemento.offsetHeight })
    }

    medir()

    // A webfont troca a métrica dos itens quando termina de carregar, e a
    // régua medida com a fonte de fallback fica fora de lugar.
    const quadro = requestAnimationFrame(medir)
    document.fonts?.ready.then(medir).catch(() => undefined)

    return () => cancelAnimationFrame(quadro)
  }, [caminho])

  return (
    <nav ref={container} className="relative flex-1 overflow-y-auto px-2.5 py-3">
      {/* A régua só aparece depois de medida, para não piscar do topo. */}
      <span
        aria-hidden
        className="marcador-ativo absolute left-2.5 w-[3px] rounded-full bg-acento"
        style={{
          transform: `translateY(${marcador?.topo ?? 0}px)`,
          height: marcador?.altura ?? 0,
          opacity: marcador ? 1 : 0,
        }}
      />

      {GRUPOS.map((grupo) => (
        <div key={grupo.titulo} className="mb-5 last:mb-0">
          <p className="px-3 pb-2 pt-1 text-2xs font-medium uppercase tracking-[0.14em] text-tinta3">
            {grupo.titulo}
          </p>
          <ul className="flex flex-col gap-0.5">
            {grupo.destinos.map((destino) => {
              const ativo = estaAtivo(caminho, destino)
              return (
                <li key={destino.href}>
                  <Link
                    ref={(elemento) => {
                      if (elemento) itens.current.set(destino.href, elemento)
                      else itens.current.delete(destino.href)
                    }}
                    href={destino.href}
                    aria-current={ativo ? 'page' : undefined}
                    className={cn(
                      'group flex items-center justify-between gap-2 rounded-[var(--raio)]',
                      'px-3 py-2.5 text-sm transition-colors',
                      'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
                      ativo
                        ? 'bg-realce font-medium text-tinta'
                        : 'text-tinta2 hover:bg-realce/60 hover:text-tinta',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <destino.Icone
                        className={cn(
                          'size-[18px] shrink-0 transition-colors duration-[var(--dur-1)]',
                          ativo ? 'text-acento' : 'text-tinta3 group-hover:text-tinta2',
                        )}
                      />
                      <span className="truncate">{destino.rotulo}</span>
                    </span>
                    {destino.tecla ? (
                      <Tecla className="opacity-0 transition-opacity duration-[var(--dur-1)] group-hover:opacity-100 group-focus-visible:opacity-100">
                        {destino.tecla}
                      </Tecla>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/**
 * Quem está logado, e com que papel.
 *
 * O papel fica AQUI e não sob o nome da organização: "dono" descreve a pessoa
 * dentro daquela conta, não a conta. Junto do nome de quem opera, ele responde
 * na hora "o que eu posso fazer neste sistema".
 */
function RodapeDoUsuario({ contexto }: { contexto: ContextoOrg }) {
  return (
    <div className="flex items-center gap-2.5 border-t border-linha px-3.5 py-3">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-full bg-realce text-xs font-semibold text-tinta2"
      >
        {iniciais(contexto.nomeUsuario)}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm text-tinta" title={contexto.emailUsuario}>
          {contexto.nomeUsuario}
        </span>
        <span className="block text-xs text-tinta3">{ROTULO_PAPEL[contexto.papel]}</span>
      </span>
      <MenuDoUsuario contexto={contexto} />
    </div>
  )
}

function MenuDoUsuario({ contexto }: { contexto: ContextoOrg }) {
  const router = useRouter()
  const { tema, alternar } = useTema()
  const [saindo, setSaindo] = useState(false)

  async function sair() {
    setSaindo(true)
    await signOut()
    router.refresh()
    router.push('/entrar')
  }

  return (
    <Menu
      gatilho={
        <Botao
          variante="fantasma"
          tamanho="icone-sm"
          aria-label="Menu da conta"
          carregando={saindo}
        >
          <IconeReticencias />
        </Botao>
      }
      itens={[
        { rotulo: tema === 'escuro' ? 'Tema claro' : 'Tema escuro', aoEscolher: alternar },
        { rotulo: 'Configurações', aoEscolher: () => router.push('/configuracoes') },
        {
          rotulo: 'Convidar membro',
          aoEscolher: () => router.push('/configuracoes#membros'),
          desabilitado: contexto.papel !== 'owner',
          motivo: 'só o dono convida e remove membros',
        },
        { rotulo: 'Sair', aoEscolher: sair, perigo: true },
      ]}
    />
  )
}
