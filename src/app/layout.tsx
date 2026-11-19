import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { Provedores } from '@/components/providers/provedores'
import { emailDisponivel } from '@/lib/email-disponivel'
import { NOME_DO_PRODUTO, TITULO_COMPLETO } from '@/lib/marca'
import { CHAVE_TEMA } from '@/lib/tema'
import './globals.css'

/**
 * Três famílias, com papéis que não se cruzam (design system, seção Tipografia):
 *
 * - **Syne** é a VOZ: marca, título de página e frase de abertura. Largura de
 *   letra incomum, então nunca abaixo de 18px e nunca em parágrafo corrido.
 * - **Archivo** é o DADO: todo o resto. Algarismos tabulares em tabela, card
 *   de indicador e gráfico — coluna de valor nunca dança. Condensada (wdth 66),
 *   é também a voz do CARTAZ — por isso o eixo de largura vem inteiro.
 * - **Instrument Serif** é a PORTA: só a frase de abertura das telas de
 *   entrada. Um peso, com itálico.
 */
/*
 * Fontes HOSPEDADAS no projeto (src/app/fontes), não baixadas do Google no build.
 * O next/font/google quebrava em todo build limpo — Docker, VPS, CI: para fonte
 * com eixo de largura (o wdth do cartaz) o Google devolve arquivo sem extensão,
 * e o carregador do Next procura .woff2. Só passava nesta máquina por causa do
 * cache. Bônus: o build não depende de rede, e nenhum navegador pede nada ao
 * Google. Arquivos: só o subconjunto latin, que já cobre os acentos do português.
 */
const archivo = localFont({
  src: [{ path: './fontes/archivo-variavel.woff2', weight: '100 900', style: 'normal' }],
  variable: '--fonte-ui',
  display: 'swap',
  // Variável em peso E largura (62–125%): o cartaz usa wdth 66.
  declarations: [{ prop: 'font-stretch', value: '62% 125%' }],
})

const syne = localFont({
  src: [{ path: './fontes/syne-variavel.woff2', weight: '600 800', style: 'normal' }],
  variable: '--fonte-display',
  display: 'swap',
})

const instrumentSerif = localFont({
  src: [
    { path: './fontes/instrument-serif.woff2', weight: '400', style: 'normal' },
    { path: './fontes/instrument-serif-italico.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--fonte-serifada',
  display: 'swap',
})

/**
 * Layout raiz. Server Component: os provedores de cliente ficam dentro de
 * <Provedores>, não aqui.
 *
 * `Camarim` é codinome (ver cabeçalho da especificação). Aparece só em texto de
 * interface e no package.json, para a troca ser um find and replace indolor.
 */
export const metadata: Metadata = {
  /*
   * Na raiz, nome + o que é: quem abre o sistema pela primeira vez, ou salva o
   * link, precisa saber que aba é aquela.
   *
   * Nas telas internas fica só "Eventos · Camarim", e isso é de propósito. O
   * navegador corta o título da aba em poucos caracteres quando há muitas
   * abertas; repetir "Gestor de festas" em todas empurraria justamente o nome
   * da TELA para fora, que é a única parte que muda e a única que ajuda a achar
   * a aba certa.
   *
   * Ícones não são configurados aqui: `favicon.ico`, `icon.png`, `apple-icon.png`,
   * `opengraph-image.png` e `manifest.ts`, em `app/`, viram as tags pela
   * convenção do App Router. Todos saem do kit da marca (`docs/marca/kit`).
   */
  title: {
    default: TITULO_COMPLETO,
    template: `%s · ${NOME_DO_PRODUTO}`,
  },
  description: 'Gestão financeira e operacional de eventos noturnos',
  robots: { index: false, follow: false },
  // A imagem de compartilhamento (link no WhatsApp) precisa de URL absoluta.
  // Sem a variável, o Next usa a da Vercel ou localhost sozinho.
  ...(process.env.NEXT_PUBLIC_APP_URL ? { metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL) } : {}),
}

export const viewport: Viewport = {
  themeColor: '#0b0a11',
  width: 'device-width',
  initialScale: 1,
  // Grade financeira no celular precisa de zoom: não travar em 1.
  maximumScale: 5,
}

/**
 * Aplica o tema antes da primeira pintura. Sem isto, quem escolheu claro vê um
 * flash escuro a cada navegação dura — e quem usa o escuro vê um flash branco,
 * que às três da manhã é agressão.
 */
const SCRIPT_TEMA = `
(function () {
  try {
    var salvo = localStorage.getItem('${CHAVE_TEMA}');
    document.documentElement.dataset.tema = salvo === 'claro' ? 'claro' : 'escuro';
  } catch (e) {
    document.documentElement.dataset.tema = 'escuro';
  }
})();
`

export default function LayoutRaiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-tema="escuro" className={`${archivo.variable} ${syne.variable} ${instrumentSerif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh bg-fundo text-tinta antialiased">
        <Provedores emailDisponivel={emailDisponivel()}>{children}</Provedores>
      </body>
    </html>
  )
}
