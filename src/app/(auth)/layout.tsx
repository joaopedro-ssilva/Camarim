import Link from 'next/link'
import type { ReactNode } from 'react'
import { MuralDeCartazes } from '@/components/layout/mural-de-cartazes'
import { hojeISO } from '@/lib/dates'
import { NOME_DO_PRODUTO } from '@/lib/marca'

/**
 * Moldura das telas de entrada (design system, tela Entrar).
 *
 * Mural, véu e grão são absolutos: quem dita a altura é o cartão, nunca a
 * parede de cartazes — senão a tela passaria da janela e ganharia rolagem.
 *
 * O mural de cartazes ao fundo, um véu com as duas luzes de palco, o grão de
 * filme por cima e o cartão no centro. Sempre no ESCURO (`data-tema`), mesmo
 * com o tema claro escolhido: o mural é imagem de noite, e vidro claro sobre
 * ele não teria contraste.
 *
 * Todas as telas de autenticação passam por aqui — as que o design não
 * desenhou herdam a mesma porta.
 */
export default function LayoutDeAutenticacao({ children }: { children: ReactNode }) {
  const ano = hojeISO().slice(0, 4)
  return (
    <div data-tema="escuro" className="relative isolate min-h-dvh overflow-hidden bg-[#09080e] text-tinta">
      <MuralDeCartazes />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(900px 620px at 8% 0%, rgba(188,242,63,0.12) 0%, rgba(188,242,63,0) 70%), radial-gradient(1000px 720px at 94% 100%, rgba(110,58,232,0.32) 0%, rgba(110,58,232,0) 72%), linear-gradient(180deg, rgba(9,8,14,0.62) 0%, rgba(9,8,14,0.50) 50%, rgba(9,8,14,0.70) 100%)',
        }}
      />
      <svg aria-hidden className="pointer-events-none absolute inset-0 size-full">
        <filter id="grao-da-entrada">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grao-da-entrada)" opacity="0.07" />
      </svg>

      <main className="relative flex min-h-dvh flex-col items-center px-4 pb-7.5 pt-9 sm:px-12">
        <span className="grow" />
        {children}
        <span className="grow" />
        <footer className="mt-8 flex flex-wrap items-center justify-center gap-3.5 text-xs text-tinta3">
          <span>
            © {ano} {NOME_DO_PRODUTO}
          </span>
          <span aria-hidden className="size-0.75 rounded-full bg-tinta4" />
          <Link href="/termos" className="text-tinta2 hover:text-tinta-forte">
            Termos de uso
          </Link>
          <Link href="/privacidade" className="text-tinta2 hover:text-tinta-forte">
            Privacidade
          </Link>
        </footer>
      </main>
    </div>
  )
}
