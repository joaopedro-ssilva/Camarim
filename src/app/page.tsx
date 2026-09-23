import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Fechamento, Perguntas, Preco, RodapeDoSite } from '@/components/site/fechamento'
import { Heroi } from '@/components/site/heroi'
import { Comparacao, Problema } from '@/components/site/problema'
import { ComoFunciona, Recursos } from '@/components/site/recursos'
import { hojeISO } from '@/lib/dates'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { getContextoOpcional } from '@/lib/tenant'

export const runtime = 'nodejs'

export const metadata: Metadata = {
  title: { absolute: `${NOME_DO_PRODUTO} — o caixa da sua festa, sem planilha` },
  description:
    'Orçamento, contas a pagar, apuração e ponto de equilíbrio de cada festa num lugar só. Feito para produtor de festa — não para contador.',
}

/**
 * A raiz é a landing page (design da tela Landing) para quem chega de fora, e
 * o Início para quem já tem conta: ninguém logado precisa ver a vitrine de
 * novo a cada visita.
 *
 * A página inteira é Server Component, sem JavaScript de cliente: as perguntas
 * abrem com `<details>` e toda a animação é CSS — que o `prefers-reduced-motion`
 * do globals.css desliga para quem pediu menos movimento.
 *
 * Sempre no escuro (`data-tema`): a landing é noite, como a tela de entrada.
 */
export default async function PaginaInicial() {
  if (await getContextoOpcional()) redirect('/dashboard')

  return (
    <div data-tema="escuro" className="min-h-dvh overflow-x-clip bg-[#07060b] text-tinta">
      <Heroi />
      <main>
        <Problema />
        <Comparacao />
        <ComoFunciona />
        <Recursos />
        <Preco />
        <Perguntas />
        <Fechamento />
      </main>
      <RodapeDoSite ano={hojeISO().slice(0, 4)} />
    </div>
  )
}
