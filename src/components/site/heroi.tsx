import Link from 'next/link'
import { Marca } from '@/components/layout/marca'
import { IconeConfere } from '@/components/ui/icones'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { Acende, Chamada, CONTEINER_DO_SITE } from './basicos'
import { PreviaDoApp } from './previa-do-app'

/** As seções, na ordem da página. O cabeçalho e o rodapé leem daqui. */
export const SECOES_DO_SITE = [
  { id: 'como-funciona', rotulo: 'Como funciona' },
  { id: 'recursos', rotulo: 'Recursos' },
  { id: 'comparacao', rotulo: `Planilha × ${NOME_DO_PRODUTO}` },
  { id: 'preco', rotulo: 'Preço' },
  { id: 'perguntas', rotulo: 'Perguntas' },
] as const

/**
 * Abertura da landing: cabeçalho, a frase serifada, as duas chamadas e a
 * prévia do app. Três fachos de luz de palco giram devagar atrás de tudo.
 */
export function Heroi() {
  return (
    <section className="relative isolate overflow-hidden bg-[radial-gradient(1000px_640px_at_50%_-8%,rgba(110,58,232,0.34)_0%,rgba(110,58,232,0)_70%),radial-gradient(700px_500px_at_6%_18%,rgba(188,242,63,0.10)_0%,rgba(188,242,63,0)_70%),#07060b] pb-6">
      <FachosDeLuz />

      <header className={`${CONTEINER_DO_SITE} flex items-center justify-between gap-8 py-6`}>
        <span className="flex items-center gap-3">
          <Marca />
          <span className="hidden rounded-full border border-acento-borda px-2.25 py-0.75 text-2xs font-bold tracking-[0.14em] text-acento sm:inline">
            BETA
          </span>
        </span>
        <nav aria-label="Seções" className="hidden items-center gap-7.5 lg:flex">
          {SECOES_DO_SITE.map((secao) => (
            <a key={secao.id} href={`#${secao.id}`} className="text-base font-medium text-tinta2 hover:text-tinta-forte">
              {secao.rotulo}
            </a>
          ))}
        </nav>
        <span className="flex items-center gap-2.5">
          <Link href="/entrar" className="hidden h-11 items-center px-4 text-base font-semibold text-tinta hover:text-tinta-forte sm:inline-flex">
            Entrar
          </Link>
          <a href="#preco" className="gel-lima inline-flex h-11 items-center whitespace-nowrap rounded-[12px] px-4.5 text-base font-semibold">
            Entrar na beta
          </a>
        </span>
      </header>

      <div className={`${CONTEINER_DO_SITE} flex flex-col items-center gap-7 pt-8 text-center sm:pt-12.5`}>
        <span className="vidro-fino inline-flex animate-[site-subir_0.9s_cubic-bezier(.2,.8,.2,1)_0.05s_both] items-center gap-3 rounded-full py-2 pl-3 pr-4">
          <span className="size-2 animate-[site-pulso-lima_2s_ease-out_infinite] rounded-full bg-acento" />
          <span className="text-sm font-semibold text-tinta-forte">Beta aberta</span>
          <span className="h-3.5 w-px bg-white/18" />
          <span className="num text-sm text-tinta2">R$ 120/mês durante a beta</span>
        </span>

        <h1 className="site-titulo-heroi max-w-280 animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.15s_both] text-tinta-forte">
          O caixa da sua festa, <Acende>sem planilha.</Acende>
        </h1>

        <p className="max-w-175 animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.3s_both] text-pretty text-lg leading-relaxed text-tinta2">
          Orçamento, contas a pagar, apuração e ponto de equilíbrio de cada festa num lugar só. Feito
          para produtor de festa — não para contador.
        </p>

        <div className="mt-1.5 flex animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.45s_both] flex-wrap items-center justify-center gap-3.5">
          <Chamada href="#preco">Entrar na beta</Chamada>
          <Chamada href="#como-funciona" variante="vidro">
            Ver como funciona
            <span aria-hidden>↓</span>
          </Chamada>
        </div>

        <ul className="flex animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.6s_both] flex-wrap items-center justify-center gap-x-6.5 gap-y-2 text-sm text-tinta2">
          {['Previsto × apurado lado a lado', 'Contas com vencimento', 'Pagantes para zerar'].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <IconeConfere className="size-3.5 text-acento" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <PreviaDoApp />
    </section>
  )
}

/** Três fachos girando devagar: lima à esquerda, violeta à direita, rosa no meio. */
function FachosDeLuz() {
  const facho =
    'pointer-events-none absolute top-0 -z-10 h-[1500px] origin-top -translate-y-80 rounded-[50%] blur-[42px]'
  return (
    <div aria-hidden>
      <span
        className={`${facho} left-[10%] w-80 animate-[site-facho-esquerdo_16s_ease-in-out_infinite] bg-[linear-gradient(180deg,rgba(210,251,99,0.30)_0%,rgba(188,242,63,0.08)_42%,rgba(0,0,0,0)_82%)]`}
      />
      <span
        className={`${facho} left-[68%] w-85 animate-[site-facho-direito_19s_ease-in-out_-4s_infinite] bg-[linear-gradient(180deg,rgba(169,139,255,0.42)_0%,rgba(110,58,232,0.14)_42%,rgba(0,0,0,0)_82%)]`}
      />
      <span
        className={`${facho} left-[42%] w-50 animate-[site-facho-meio_12s_ease-in-out_-2s_infinite] bg-[linear-gradient(180deg,rgba(255,122,146,0.14)_0%,rgba(255,77,109,0.03)_42%,rgba(0,0,0,0)_82%)]`}
      />
      <svg className="pointer-events-none absolute inset-0 -z-10 size-full">
        <filter id="grao-do-site">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grao-do-site)" opacity="0.06" />
      </svg>
    </div>
  )
}
