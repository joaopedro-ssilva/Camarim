import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { Provedores } from '@/components/providers/provedores'
import { NOME_DO_PRODUTO, TITULO_COMPLETO } from '@/lib/marca'
import { CHAVE_TEMA } from '@/lib/tema'
import './globals.css'

/**
 * Archivo: um grotesco desenhado para dados e sinalização, com figuras
 * tabulares de verdade e eixo de largura. A hierarquia sai de peso e largura
 * DENTRO da mesma família — a cifra dominante usa 112% de largura, o corpo usa
 * 100%. Uma família, duas personalidades, um arquivo baixado.
 *
 * Inter seria o default de todo mundo; a escolha aqui é deliberada.
 */
const archivo = Archivo({
  subsets: ['latin'],
  variable: '--fonte-ui',
  display: 'swap',
  axes: ['wdth'],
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
   * O ícone da aba não é configurado aqui: `app/icon.svg` vira o favicon pela
   * convenção do App Router.
   */
  title: {
    default: TITULO_COMPLETO,
    template: `%s · ${NOME_DO_PRODUTO}`,
  },
  description: 'Gestão financeira e operacional de eventos noturnos',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0a0b0d',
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
    <html lang="pt-BR" data-tema="escuro" className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-dvh bg-fundo text-tinta antialiased">
        <Provedores>{children}</Provedores>
      </body>
    </html>
  )
}
