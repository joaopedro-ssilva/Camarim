'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Marca, SinalDaMarca } from '@/components/layout/marca'
import { Botao } from '@/components/ui/botao'
import { Tecla, useAtalho } from '@/components/ui/atalho'
import { Menu, IconeReticencias } from '@/components/ui/menu'
import {
  IconeCaixa,
  IconeCalendario,
  IconeCasa,
  IconeComparativo,
  IconeConfere,
  IconeEngrenagem,
  IconeEtiqueta,
  IconeLocal,
  IconeMais,
  IconeMegafone,
  IconeMensal,
  IconePessoas,
  IconeRecibo,
  IconeTrocar,
} from '@/components/ui/icones'
import { useTema } from '@/components/providers/tema'
import { authClient, signOut } from '@/lib/auth-client'
import { PrimeirasPerguntas } from '@/components/organizacao/primeiras-perguntas'
import { AceiteDosTermos } from '@/components/organizacao/aceite-dos-termos'
import { TERMOS_COMPLETOS, VERSAO_DOS_TERMOS } from '@/lib/termos'
import { PaletaDeComandos } from './paleta-de-comandos'
import { IndicadorDeSalvamento } from '@/components/grades/indicador-de-salvamento'
import { podeExecutar, ROTULO_PAPEL, rotuloDoAcesso } from '@/lib/papeis'
import type { OrganizacaoDaPessoa } from '@/lib/minhas-organizacoes'
import type { ContextoOrg } from '@/lib/tenant'
import { ProvedorDePermissoes } from '@/components/providers/permissoes'
import { ProvedorDePreferencias } from '@/components/providers/preferencias'
import type { Preferencias } from '@/lib/preferencias'
import type { AjustesDeTela, NomeDeAjuste } from '@/lib/ajustes'
import { cn, iniciais } from '@/lib/ui'

/**
 * Casca da aplicação: barra lateral no desktop, barra inferior no celular.
 *
 * Barra lateral de 264px fixos (grade do design system), em três faixas: a
 * marca e a CONTA em cima, a navegação agrupada por natureza do trabalho no
 * meio, e quem está logado embaixo. O conteúdo recebe a luz de palco — lima à
 * esquerda, violeta à direita — que é o que dá aos cards de vidro algo para
 * refratar.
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
  /**
   * Ajuste que governa este destino. Ausente = sempre visível.
   *
   * Fica na DEFINIÇÃO do destino, e não num `if` na renderização, por um motivo
   * concreto: o atalho de teclado e a barra do celular leem esta mesma lista.
   * Com o ajuste aqui, desligar uma tela esconde o item, apaga o atalho e tira
   * da barra do celular de uma vez — e não há como esconder o item e esquecer o
   * atalho, que deixaria uma tecla levando a uma tela escondida.
   */
  ajuste?: NomeDeAjuste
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
      { href: '/a-pagar', rotulo: 'Contas a pagar', Icone: IconeRecibo, tecla: 'P', ajuste: 'mostrarContasAPagar' },
      { href: '/comparativo', rotulo: 'Comparativo', Icone: IconeComparativo, tecla: 'C', ajuste: 'mostrarComparativo' },
      { href: '/mensal', rotulo: 'Mensal', Icone: IconeMensal, tecla: 'M', ajuste: 'mostrarMensal' },
      { href: '/estoque', rotulo: 'Estoque', Icone: IconeCaixa, tecla: 'S', ajuste: 'mostrarEstoque' },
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

/** Barra inferior no celular: os destinos mais usados. */
const NO_CELULAR: Destino[] = [
  { href: '/dashboard', rotulo: 'Início', Icone: IconeCasa },
  { href: '/eventos', rotulo: 'Eventos', Icone: IconeCalendario },
  // A pagar entra no lugar de Mensal: pagar conta é o que se faz do telefone,
  // na fila do banco; fechar o mês se faz sentado.
  { href: '/a-pagar', rotulo: 'A pagar', Icone: IconeRecibo, ajuste: 'mostrarContasAPagar' },
  { href: '/cadastros/pessoas', rotulo: 'Cadastros', Icone: IconePessoas, prefixo: '/cadastros' },
]

function estaAtivo(caminho: string, destino: Destino): boolean {
  const prefixo = destino.prefixo ?? destino.href
  return caminho === prefixo || caminho.startsWith(`${prefixo}/`)
}

/**
 * Destino sem ajuste, ou destino cujo ajuste está ligado. Cadastros some para o
 * membro restrito a eventos escolhidos: a rota responde 404 para ele (o layout
 * de /cadastros), e item de menu que leva a 404 é pior que item nenhum.
 */
function visivel(destino: Destino, ajustes: AjustesDeTela, restrito: boolean): boolean {
  if (restrito && (destino.prefixo ?? destino.href).startsWith('/cadastros')) return false
  // O restrito lança na folha do evento dele; a tela Estoque é da produtora.
  if (restrito && destino.href === '/estoque') return false
  return destino.ajuste === undefined || ajustes[destino.ajuste]
}

export function Casca({
  contexto,
  organizacoes,
  imagensDisponiveis,
  preferencias,
  children,
}: {
  contexto: ContextoOrg
  /** As organizações da pessoa, com o papel em cada uma (lib/minhas-organizacoes.ts). */
  organizacoes: OrganizacaoDaPessoa[]
  /** Há onde guardar imagem neste ambiente (lib/armazenamento.ts)? */
  imagensDisponiveis: boolean
  /** O que a pessoa escolheu ver da última vez (lib/preferencias.ts). */
  preferencias: Preferencias
  children: ReactNode
}) {
  const caminho = usePathname()
  const router = useRouter()
  const { ajustes } = contexto

  /*
   * A navegação filtrada pelos ajustes da organização. `useMemo` porque a régua
   * lima do item ativo mede os itens num `useLayoutEffect`: lista nova a cada
   * render remediria a cada render.
   */
  const grupos = useMemo(
    () =>
      GRUPOS.map((grupo) => ({
        ...grupo,
        destinos: grupo.destinos.filter((destino) => visivel(destino, ajustes, contexto.restrito)),
      })).filter((grupo) => grupo.destinos.length > 0),
    [ajustes, contexto.restrito],
  )
  const noCelular = useMemo(
    () => NO_CELULAR.filter((destino) => visivel(destino, ajustes, contexto.restrito)),
    [ajustes, contexto.restrito],
  )

  useAtalho('i', () => router.push('/dashboard'), {
    descricao: 'Ir para o início',
    grupo: 'navegação',
  })
  useAtalho('e', () => router.push('/eventos'), {
    descricao: 'Ir para eventos',
    grupo: 'navegação',
  })
  /*
   * Atalho de tela escondida não existe: com `ativo: false` o `useAtalho` não
   * registra. Sem isso a tecla levaria a uma tela que a organização desligou, e
   * o painel do `?` anunciaria um destino que não está na barra.
   */
  useAtalho('c', () => router.push('/comparativo'), {
    descricao: 'Ir para o comparativo',
    grupo: 'navegação',
    ativo: ajustes.mostrarComparativo,
  })
  useAtalho('m', () => router.push('/mensal'), {
    descricao: 'Ir para o mensal',
    grupo: 'navegação',
    ativo: ajustes.mostrarMensal,
  })
  // P de pagar. "A", de "a pagar", é inicial de nada e colide com a leitura.
  useAtalho('p', () => router.push('/a-pagar'), {
    descricao: 'Ir para contas a pagar',
    grupo: 'navegação',
    ativo: ajustes.mostrarContasAPagar,
  })
  // S de stock: E já é Eventos, e K se confundiria com Ctrl+K.
  useAtalho('s', () => router.push('/estoque'), {
    descricao: 'Ir para o estoque',
    grupo: 'navegação',
    ativo: ajustes.mostrarEstoque && !contexto.restrito,
  })

  const nomeDaConta = contexto.nomeFantasia ?? contexto.nomeOrganizacao

  /*
   * As seis perguntas do primeiro acesso, por cima de QUALQUER tela, enquanto a
   * organização não respondeu nem pulou. Moram aqui, e não numa rota, para que
   * não haja por onde sair delas: o link da barra lateral leva a outra tela, e
   * a outra tela também monta a casca. Só para quem decide pela organização.
   */
  // Versão aceita diferente da vigente pede aceite de novo (termos de uso, "Mudanças").
  // Só com o texto completo (lib/termos.ts, TERMOS_COMPLETOS).
  const deveAceitar = TERMOS_COMPLETOS && contexto.termosVersaoAceita !== VERSAO_DOS_TERMOS

  const deveResponder =
    contexto.onboardingEm === null && podeExecutar(contexto, 'gerenciar_cadastros')

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      {/*
        Salto para o conteúdo. Invisível até receber foco — a barra lateral tem
        onze destinos, e sem isto quem navega por teclado atravessa os onze em
        TODA página.
      */}
      <a
        href="#conteudo"
        className={cn(
          'sr-only z-50 rounded-[var(--raio)] bg-acento px-3 py-2 text-sm font-semibold',
          'text-sobre-acento',
          'focus:not-sr-only focus:absolute focus:left-3 focus:top-3',
        )}
      >
        Pular para o conteúdo
      </a>

      {/*
        `sticky top-0 h-dvh`: a barra não sobe junto com a página numa grade
        longa. A nav de dentro é que rola quando os destinos não cabem.
      */}
      <aside
        className={cn(
          'hidden w-66 shrink-0 flex-col border-r border-linha bg-afundado lg:flex',
          'lg:sticky lg:top-0 lg:h-dvh',
        )}
      >
        <Marca className="px-5 pb-4 pt-5.5" />
        <div className="px-3.5 pb-1.5">
          <SeletorDeOrganizacao contexto={contexto} nome={nomeDaConta} organizacoes={organizacoes} />
        </div>
        <NavegacaoLateral caminho={caminho} grupos={grupos} />
        <RodapeDoUsuario contexto={contexto} />
      </aside>

      <header className="flex items-center justify-between gap-3 border-b border-linha bg-afundado px-4 py-3 lg:hidden">
        <span className="flex min-w-0 items-center gap-2.5">
          <SinalDaMarca pequeno className="size-7 shrink-0" />
          <SeletorDeOrganizacao
            contexto={contexto}
            nome={nomeDaConta}
            organizacoes={organizacoes}
            compacto
          />
        </span>
        <MenuDoUsuario contexto={contexto} />
      </header>

      <main id="conteudo" tabIndex={-1} className="palco @container min-w-0 flex-1 pb-20 lg:pb-0">
        <ProvedorDePermissoes
          podeCadastrar={podeExecutar(contexto, 'gerenciar_cadastros')}
          imagensDisponiveis={imagensDisponiveis}
        >
          <ProvedorDePreferencias inicial={preferencias}>{children}</ProvedorDePreferencias>
        </ProvedorDePermissoes>
      </main>

      {/* Aceite primeiro: as perguntas esperam a pessoa aceitar a versão vigente. */}
      {deveAceitar ? (
        <AceiteDosTermos jaAceitouAntes={contexto.termosVersaoAceita !== null} />
      ) : deveResponder ? (
        <PrimeirasPerguntas />
      ) : null}
      {/*
        "Salvando…" / "Salvo" de toda gravação da tela. Fora do <main>, que é
        @container e prenderia o `fixed` a ele. Canto ESQUERDO do conteúdo: o
        direito é dos avisos. No celular, acima da barra de baixo.
      */}
      <div className="pointer-events-none fixed bottom-22 left-4 z-40 lg:bottom-4 lg:left-70">
        <IndicadorDeSalvamento className="vidro rounded-full px-3 py-1.5" />
      </div>
      <PaletaDeComandos
        destinos={grupos.flatMap((grupo) => grupo.destinos)}
        podeCriarEvento={podeExecutar(contexto, 'editar_dados')}
        timezone={contexto.timezone}
      />

      {/* Barra inferior no celular: onde o polegar alcança. */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-linha bg-afundado/95 backdrop-blur-lg lg:hidden">
        {noCelular.map((destino) => {
          const ativo = estaAtivo(caminho, destino)
          return (
            <Link
              key={destino.href}
              href={destino.href}
              aria-current={ativo ? 'page' : undefined}
              className={cn(
                'flex-1 py-2.5 text-center text-2xs font-medium transition-colors',
                'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
                ativo ? 'text-tinta-forte' : 'text-tinta3',
              )}
            >
              <destino.Icone
                className={cn('mx-auto mb-1 size-5.5', ativo ? 'text-acento' : 'text-tinta3')}
              />
              {destino.rotulo}
            </Link>
          )
        })}
        {/*
          O resto da navegação. Sem isto, abaixo de 1024px não havia caminho
          até Comparativo, Mensal e três dos quatro cadastros: a barra tem
          espaço para quatro destinos e o menu do usuário só leva a Configurações.
        */}
        <Menu
          titulo="Ir para"
          alinhamento="end"
          itens={grupos
            .flatMap((grupo) => grupo.destinos)
            .filter((destino) => !noCelular.some((noBar) => noBar.href === destino.href))
            .map((destino) => ({
              rotulo: destino.rotulo,
              icone: <destino.Icone />,
              aoEscolher: () => router.push(destino.href),
            }))}
          gatilho={
            <button
              type="button"
              className="flex-1 py-2.5 text-center text-2xs font-medium text-tinta3 transition-colors duration-[var(--dur-1)]"
            >
              <span className="mx-auto mb-1 grid size-5.5 place-items-center"><IconeReticencias /></span>
              Mais
            </button>
          }
        />
      </nav>
    </div>
  )
}

/** Emblema da conta: a logo da produtora, ou as iniciais num quadrado lima suave. */
function EmblemaDaConta({
  texto,
  logo,
  className,
}: {
  texto: string
  logo?: string | null
  className?: string
}) {
  if (logo) {
    return (
      <span
        aria-hidden
        className={cn(
          'grid size-8 shrink-0 place-items-center overflow-hidden rounded-[9px] border border-linha-forte bg-white/[0.04]',
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- WebP já recomprimido no servidor (lib/imagem.ts). */}
        <img src={logo} alt="" className="size-full object-contain" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-[9px] text-2xs font-bold tracking-[0.02em]',
        'border border-[rgba(188,242,63,0.32)] bg-[rgba(188,242,63,0.14)] text-acento',
        className,
      )}
    >
      {iniciais(texto)}
    </span>
  )
}

/**
 * Seletor de organização: o botão de vidro do topo da barra.
 *
 * Responde "em que conta eu estou" e troca de conta para quem é membro de
 * mais de uma. A troca passa pelo Better Auth, que confere o vínculo e grava a
 * organização ativa NA SESSÃO — o `organizacaoId` continua vindo só do servidor
 * (regra 4); o cliente nunca o envia para uma rota de dados.
 */
function SeletorDeOrganizacao({
  contexto,
  nome,
  organizacoes,
  compacto = false,
}: {
  contexto: ContextoOrg
  nome: string
  organizacoes: OrganizacaoDaPessoa[]
  /**
   * No cabeçalho do celular e do tablet: só o emblema, o nome e a seta. Antes
   * dele, abaixo de 1024px não havia como trocar de produtora — o seletor
   * morava só na barra lateral.
   */
  compacto?: boolean
}) {
  const router = useRouter()
  const [trocando, setTrocando] = useState(false)

  async function trocar(organizacaoId: string) {
    if (organizacaoId === contexto.organizacaoId) return
    setTrocando(true)
    await authClient.organization.setActive({ organizationId: organizacaoId })
    router.push('/dashboard')
    router.refresh()
    setTrocando(false)
  }

  return (
    <DropdownMenu.Root>
      {compacto ? (
        <DropdownMenu.Trigger
          aria-label={`Organização: ${nome}. Trocar de organização`}
          className={cn(
            'flex min-w-0 items-center gap-2 rounded-[10px] py-1 pl-1 pr-2 text-left',
            'hover:bg-white/[0.05] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
            trocando && 'opacity-60',
          )}
        >
          <EmblemaDaConta texto={nome} logo={contexto.logoUrl} className="size-7" />
          <span className="truncate text-sm font-semibold text-tinta-forte">{nome}</span>
          <IconeTrocar className="size-3.5 shrink-0 text-tinta3" />
        </DropdownMenu.Trigger>
      ) : (
        <DropdownMenu.Trigger
          className={cn(
            'vidro-fino flex h-13.5 w-full items-center gap-3 rounded-[14px] px-3 text-left',
            'transition-[background] duration-[var(--dur-1)]',
            'hover:[background:var(--vidro-fino-fundo-hover)]',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
            trocando && 'opacity-60',
          )}
        >
          <EmblemaDaConta texto={nome} logo={contexto.logoUrl} />
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="truncate text-sm font-semibold leading-tight text-tinta" title={nome}>
              {nome}
            </span>
            <span className="text-2xs text-tinta3">Organização</span>
          </span>
          <IconeTrocar className="size-4 shrink-0 text-tinta3" />
        </DropdownMenu.Trigger>
      )}
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={6}
          className={cn(
            'camada-entra z-50 rounded-[var(--raio-medio)] p-1.5',
            compacto ? 'w-64 max-w-[calc(100vw-2rem)]' : 'w-(--radix-dropdown-menu-trigger-width)',
            'border border-[var(--vidro-borda)] bg-realce/95 shadow-elev2 backdrop-blur-xl',
          )}
        >
          {/*
            No celular, o menu abre com a conta atual em destaque — logo grande,
            nome inteiro e o seu acesso —, porque o cabeçalho só tem espaço para
            o emblema pequeno e o nome cortado.
          */}
          {compacto ? (
            <div className="mb-1 flex items-center gap-3 border-b border-linha px-2 pb-3 pt-2">
              <EmblemaDaConta texto={nome} logo={contexto.logoUrl} className="size-12 rounded-[12px] text-sm" />
              <span className="min-w-0">
                <span className="block text-base font-semibold leading-tight text-tinta-forte">{nome}</span>
                <span className="block text-xs text-tinta3">{rotuloDoAcesso(contexto)}</span>
              </span>
            </div>
          ) : null}
          <DropdownMenu.Label className="rotulo px-3 pb-1.5 pt-1.5">Suas organizações</DropdownMenu.Label>
          {organizacoes.map((organizacao) => {
            const atual = organizacao.id === contexto.organizacaoId
            return (
              <DropdownMenu.Item
                key={organizacao.id}
                onSelect={() => void trocar(organizacao.id)}
                className={cn(
                  'flex cursor-default items-center gap-2.5 rounded-[10px] px-2 py-2 text-sm outline-none',
                  'data-[highlighted]:bg-white/[0.07]',
                )}
              >
                <EmblemaDaConta
                  texto={organizacao.nome}
                  logo={atual ? contexto.logoUrl : null}
                  className="size-8"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-tinta">{organizacao.nome}</span>
                  {/* O papel da conta ATUAL vem do contexto: ele sabe do "Por evento". */}
                  <span className="block text-2xs text-tinta3">
                    {atual ? rotuloDoAcesso(contexto) : ROTULO_PAPEL[organizacao.papel]}
                  </span>
                </span>
                {atual ? <IconeConfere className="size-4 text-acento" /> : null}
              </DropdownMenu.Item>
            )
          })}
          <DropdownMenu.Separator className="mx-1 my-1 h-px bg-linha" />
          <DropdownMenu.Item
            onSelect={() => router.push('/criar-organizacao')}
            className={cn(
              'flex cursor-default items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium text-tinta2 outline-none',
              'data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-tinta',
            )}
          >
            <IconeMais className="size-4" />
            Criar organização
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

/**
 * A régua lima do item ativo desliza entre os destinos.
 *
 * É um único elemento posicionado por medição, e não uma borda por item: assim
 * a transição é de `transform`, que a GPU resolve sem recalcular layout.
 */
function NavegacaoLateral({ caminho, grupos }: { caminho: string; grupos: Grupo[] }) {
  const itens = useRef(new Map<string, HTMLAnchorElement>())
  const [marcador, setMarcador] = useState<number | null>(null)

  useLayoutEffect(() => {
    function medir() {
      const ativo = grupos
        .flatMap((grupo) => grupo.destinos)
        .find((destino) => estaAtivo(caminho, destino))
      const elemento = ativo ? itens.current.get(ativo.href) : undefined
      if (!elemento) {
        setMarcador(null)
        return
      }
      // Centro vertical do item, menos metade da régua (20px).
      setMarcador(elemento.offsetTop + elemento.offsetHeight / 2 - 10)
    }

    medir()
    const quadro = requestAnimationFrame(medir)
    document.fonts?.ready.then(medir).catch(() => undefined)
    return () => cancelAnimationFrame(quadro)
  }, [caminho, grupos])

  return (
    <nav className="relative flex-1 overflow-y-auto px-3.5 pb-4">
      <span
        aria-hidden
        className="marcador-ativo absolute left-6.25 top-0 z-10 h-5 w-[3px] rounded-[2px] bg-acento"
        style={{
          transform: `translateY(${marcador ?? 0}px)`,
          opacity: marcador === null ? 0 : 1,
        }}
      />

      {grupos.map((grupo) => (
        <div key={grupo.titulo}>
          <p className="px-3 pb-2 pt-5 text-2xs font-semibold uppercase tracking-[0.16em] text-tinta3">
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
                      'group flex h-11 items-center justify-between gap-3 rounded-[var(--raio)]',
                      'pl-6.5 pr-3.5 text-base transition-colors',
                      'duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
                      ativo
                        ? 'bg-realce font-semibold text-tinta-forte'
                        : 'font-medium text-tinta3 hover:bg-realce/60 hover:text-tinta',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <destino.Icone
                        className={cn(
                          'size-5 shrink-0 transition-colors duration-[var(--dur-1)]',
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
 * Quem está logado, e com que papel. O papel descreve a PESSOA dentro da
 * conta, por isso mora aqui e não sob o nome da organização.
 */
function RodapeDoUsuario({ contexto }: { contexto: ContextoOrg }) {
  return (
    <div className="flex items-center gap-3 border-t border-linha px-4 py-3.5">
      <span
        aria-hidden
        className="grid size-8.5 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-xs font-semibold text-tinta"
      >
        {iniciais(contexto.nomeUsuario)}
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-semibold text-tinta" title={contexto.emailUsuario}>
          {contexto.nomeUsuario}
        </span>
        <span className="mt-0.5 block text-2xs text-tinta3">{rotuloDoAcesso(contexto)}</span>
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
          aria-label="Opções da conta"
          carregando={saindo}
          className="text-tinta3"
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
