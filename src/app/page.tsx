import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Fechamento, Perguntas, RodapeDoSite } from '@/components/site/fechamento'
import { CabecalhoDoSite, Heroi } from '@/components/site/heroi'
import { Problema } from '@/components/site/problema'
import { Confianca, ParaQuem } from '@/components/site/publico'
import { ComoFunciona, Recursos } from '@/components/site/recursos'
import { hojeISO } from '@/lib/dates'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { getContextoOpcional } from '@/lib/tenant'

export const runtime = 'nodejs'

export const metadata: Metadata = {
  title: { absolute: `${NOME_DO_PRODUTO} — o caixa da sua festa, sem planilha` },
  description:
    'Orçamento, contas a pagar e resultado de cada festa num lugar só, com cada festa nova comparada às anteriores. Gestão para produtores de eventos.',
}

/** A folha clara do meio e do fim da página. Ver o comentário de PaginaInicial. */
const FOLHA_CLARA = 'relative bg-fundo text-tinta'

/**
 * A raiz é a landing page para quem chega de fora, e o Início para quem já tem
 * conta: ninguém logado precisa ver a vitrine de novo a cada visita.
 *
 * A página inteira é Server Component, sem JavaScript de cliente: as perguntas
 * abrem com `<details>` e toda a animação é CSS — que o `prefers-reduced-motion`
 * do globals.css desliga para quem pediu menos movimento.
 *
 * O ritmo é ESCURO, CLARO, ESCURO, CLARO, e cada troca é uma mudança de
 * assunto: a noite (promessa e problema), o dia (como funciona, o que tem), a
 * noite de novo (para quem, segurança), o dia (dúvidas e o convite). O tema
 * vem de `data-tema` em cada folha; o tema escolhido no app não vale aqui. As
 * folhas claras sobem por cima da escura de antes com o canto arredondado.
 *
 * Sem preço, por enquanto: ver o comentário no topo de fechamento.tsx.
 */
export default async function PaginaInicial() {
  if (await getContextoOpcional()) redirect('/dashboard')

  return (
    <div data-tema="escuro" className="min-h-dvh overflow-x-clip bg-[#07060b] text-tinta">
      <CabecalhoDoSite />
      <Heroi />
      <main>
        <Problema />
        <div data-tema="claro" className={`${FOLHA_CLARA} z-10 -mt-10 rounded-t-[40px]`}>
          <ComoFunciona />
          <Recursos />
        </div>
        <div className="folha-sob-demanda relative z-20 -mt-10 overflow-hidden rounded-t-[40px] bg-[#07060b]">
          <ParaQuem />
          <Confianca />
        </div>
        <div data-tema="claro" className={`folha-sob-demanda ${FOLHA_CLARA} z-30 -mt-10 rounded-[40px]`}>
          <Perguntas />
          <Fechamento />
        </div>
      </main>
      <RodapeDoSite ano={hojeISO().slice(0, 4)} />
    </div>
  )
}
