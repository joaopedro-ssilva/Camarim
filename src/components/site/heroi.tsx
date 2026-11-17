import Link from 'next/link'
import { Marca } from '@/components/layout/marca'
import { IconeConfere } from '@/components/ui/icones'
import { Acende, CartazPequeno, Chamada, CONTEINER_DO_SITE } from './basicos'
import { PreviaDoApp } from './previa-do-app'

/** As seções, na ordem da página. O cabeçalho e o rodapé leem daqui. */
export const SECOES_DO_SITE = [
  { id: 'como-funciona', rotulo: 'Como funciona' },
  { id: 'recursos', rotulo: 'Recursos' },
  { id: 'para-quem', rotulo: 'Para quem' },
  { id: 'perguntas', rotulo: 'Perguntas' },
] as const

/**
 * O cabeçalho flutuante: uma pílula escura fixa no alto, que segue a leitura
 * por cima das seções claras e escuras. É `fixed`, e não `sticky`, para o hero
 * começar no topo da página por baixo dela, com a luz de palco inteira.
 *
 * Sempre escuro (`data-tema`), inclusive sobre seção clara: é a mesma peça do
 * começo ao fim, e a ação principal é o lima dela.
 */
export function CabecalhoDoSite() {
  return (
    <header data-tema="escuro" className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3 sm:top-4">
      <div className="pointer-events-auto mx-auto flex h-15 max-w-250 items-center justify-between gap-3 rounded-full border border-white/10 bg-[rgba(12,11,18,0.72)] pl-4 pr-2 sm:gap-6 sm:pl-5 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl">
        <Link href="/" aria-label="Início do site" className="flex min-w-0 items-center gap-3">
          <Marca />
        </Link>
        <nav aria-label="Seções" className="hidden items-center gap-7 lg:flex">
          {SECOES_DO_SITE.map((secao) => (
            <a
              key={secao.id}
              href={`#${secao.id}`}
              className="text-base font-medium text-tinta2 transition-colors duration-[var(--dur-1)] hover:text-tinta-forte"
            >
              {secao.rotulo}
            </a>
          ))}
        </nav>
        <span className="flex items-center gap-1.5">
          <Link
            href="/entrar"
            className="hidden h-11 items-center rounded-full px-4 text-base font-semibold text-tinta hover:text-tinta-forte sm:inline-flex"
          >
            Entrar
          </Link>
          <Link
            href="/cadastrar"
            className="gel-lima inline-flex h-11 items-center whitespace-nowrap rounded-full px-4.5 text-base font-semibold sm:px-5"
          >
            Começar<span className="hidden sm:inline">&nbsp;agora</span>
          </Link>
        </span>
      </div>
    </header>
  )
}

/**
 * Os três números do hero. São FATOS do produto, não do mercado: nenhum número
 * de mercado entra na landing sem fonte (é a regra do roteiro de pitch também).
 */
const NUMEROS_DO_HEROI = [
  { numero: '4', unidade: 'passos', texto: 'da festa criada ao caixa fechado' },
  { numero: '1', unidade: 'fila', texto: 'com as contas de todas as festas' },
  { numero: '0', unidade: 'fórmula', texto: 'para você montar ou conferir' },
] as const

/**
 * Abertura da landing: à esquerda a promessa e a ação, à direita uma colagem
 * de peças do produto. Embaixo, a prévia do Início inteiro — a resposta a "o
 * que é isso?" sem precisar rolar até os recursos.
 */
export function Heroi() {
  return (
    <section className="relative isolate overflow-hidden bg-[#07060b] bg-[image:radial-gradient(900px_620px_at_88%_8%,rgba(188,242,63,0.20)_0%,rgba(188,242,63,0)_68%),radial-gradient(900px_600px_at_0%_40%,rgba(110,58,232,0.26)_0%,rgba(110,58,232,0)_70%)] pb-10 pt-28 sm:pt-32">
      <FachosDeLuz />

      <div
        className={`${CONTEINER_DO_SITE} grid grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-8`}
      >
        <div className="flex flex-col items-start gap-7">
          <span className="vidro-fino inline-flex animate-[site-subir_0.9s_cubic-bezier(.2,.8,.2,1)_0.05s_both] items-center gap-2.5 rounded-full py-1.75 pl-3 pr-4">
            <span className="size-2 animate-[site-pulso-lima_2s_ease-out_infinite] rounded-full bg-acento" />
            <span className="text-sm font-semibold text-tinta-forte">Gestão para produtores de eventos</span>
          </span>

          <h1 className="site-titulo-heroi animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.15s_both] text-tinta-forte">
            O caixa da sua festa, <Acende>sem planilha.</Acende>
          </h1>

          <p className="max-w-130 animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.3s_both] text-pretty text-lg leading-relaxed text-tinta2">
            Orçamento, contas a pagar e resultado de cada festa num lugar só — e cada festa nova
            já nasce comparada com as anteriores.
          </p>

          <div className="flex animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.45s_both] flex-wrap items-center gap-3">
            <Chamada href="/cadastrar">Começar agora</Chamada>
            <Chamada href="#como-funciona" variante="vidro">
              Ver como funciona
            </Chamada>
          </div>

          <ul className="flex animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.6s_both] flex-wrap gap-x-5 gap-y-2 text-sm text-tinta2">
            {['Funciona no celular', 'Equipe com acesso próprio', 'Seus dados só seus'].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <IconeConfere className="size-3.5 text-acento" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <ColagemDoHeroi />
      </div>

      <dl
        className={`${CONTEINER_DO_SITE} mt-16 grid animate-[site-subir_1s_cubic-bezier(.2,.8,.2,1)_0.75s_both] gap-x-8 gap-y-6 border-t border-white/8 pt-8 sm:grid-cols-3 lg:mt-20`}
      >
        {NUMEROS_DO_HEROI.map((item) => (
          <div key={item.unidade} className="flex items-end gap-3.5">
            <dt className="site-numero-medio num text-tinta-forte">{item.numero}</dt>
            <dd className="flex flex-col pb-1 text-sm leading-snug text-tinta3">
              <span className="text-md font-semibold text-acento">{item.unidade}</span>
              {item.texto}
            </dd>
          </div>
        ))}
      </dl>

      <div className={`${CONTEINER_DO_SITE} mt-24 flex flex-col items-center gap-4 text-center sm:mt-28`}>
        <span className="site-sobrancelha text-tinta3">O sistema</span>
        <h2 className="site-titulo max-w-205 text-tinta-forte">
          A noite inteira, <Acende>numa tela só.</Acende>
        </h2>
      </div>
      <PreviaDoApp />
    </section>
  )
}

/**
 * A colagem à direita do título: três cartazes em leque e três peças do
 * sistema flutuando por cima. Desenho, não dado: números fixos, `aria-hidden`.
 *
 * Montada num palco de 540×500 e reduzida por `scale` abaixo de `sm` — a mesma
 * técnica da prévia, para as peças usarem a escala de sempre.
 */
function ColagemDoHeroi() {
  return (
    <div
      aria-hidden
      className="h-[18.75rem] w-full overflow-hidden sm:h-[31.25rem] sm:overflow-visible animate-[site-subir_1.2s_cubic-bezier(.2,.8,.2,1)_0.35s_both]"
    >
      <div className="relative left-1/2 grid h-125 w-135 origin-top -translate-x-1/2 scale-[0.6] sm:scale-100">
        {/* A luz por trás do leque. */}
        <span className="absolute left-1/2 top-1/2 -z-10 size-110 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(188,242,63,0.28)_0%,rgba(188,242,63,0)_65%)] blur-2xl" />

        <div className="flex items-center justify-center pb-20 [grid-area:1/1]">
          <span className="-mr-16 mt-10 -rotate-12">
            <CartazPequeno cor="ambar" data="SEX 14.11" serie="Sexta" edicao="Baile" semente="heroi-1" className="h-64 w-48 animate-[site-flutuar_7s_ease-in-out_-1s_infinite]" />
          </span>
          <span className="relative z-10">
            <CartazPequeno cor="violeta" data="HOJE · SÁB 15.11" serie="Noite do" edicao="Charme" semente="heroi-2" className="h-76 w-57 animate-[site-flutuar_7s_ease-in-out_-3s_infinite]" />
          </span>
          <span className="-ml-16 mt-10 rotate-12">
            <CartazPequeno cor="rosa" data="SÁB 22.11" serie="Baile da" edicao="Orla" semente="heroi-3" className="h-64 w-48 animate-[site-flutuar_7s_ease-in-out_-5s_infinite]" />
          </span>
        </div>

        <div className="vidro-parado relative z-20 mt-2 flex w-60 flex-col gap-1.5 self-start justify-self-end rounded-[18px] px-4.5 py-4 [grid-area:1/1] animate-[site-flutuar_6s_ease-in-out_infinite]">
          <span className="rotulo !text-tinta2">Resultado da festa</span>
          <span className="cifra num text-2xl text-[var(--valor-apurado)]">R$ 12.881,80</span>
          <span className="inline-flex self-start rounded-full border border-acento-borda bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">
            31% acima do previsto
          </span>
        </div>

        <div className="vidro-parado relative z-20 -ml-2 mb-0 flex w-56 flex-col gap-2 self-end justify-self-start rounded-[18px] px-4.5 py-4 [grid-area:1/1] animate-[site-flutuar_7s_ease-in-out_-2.5s_infinite]">
          <span className="rotulo !text-tinta2">Ponto de equilíbrio</span>
          <span className="flex items-baseline gap-2">
            <span className="cifra num text-2xl text-tinta-forte">964</span>
            <span className="text-xs text-tinta2">pagantes</span>
          </span>
          <span className="block h-2 rounded-full bg-white/8">
            <span className="block h-2 w-4/5 origin-left animate-[site-brotar-x_1.4s_cubic-bezier(.2,.8,.2,1)_1.2s_both] rounded-full bg-[linear-gradient(90deg,rgba(110,58,232,0.5),#8b5cff)]" />
          </span>
        </div>

        <div className="vidro-parado relative z-20 mb-30 flex w-64 items-center gap-3 self-end justify-self-end rounded-[16px] px-4 py-3 [grid-area:1/1] animate-[site-chegar_0.8s_cubic-bezier(.2,.8,.2,1)_1.6s_both]">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-acento-borda bg-acento-suave text-acento">
            <IconeConfere className="size-4" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-tinta-forte">Pagamento registrado</span>
            <span className="num text-xs text-tinta2">cachê DJ · R$ 3.500,00</span>
          </span>
        </div>
      </div>
    </div>
  )
}

/**
 * Dois fachos de luz de palco, lima e violeta — PARADOS. Giravam devagar, mas
 * cada um tem 1500px de altura com blur(42px), e girar obrigava o navegador a
 * refazer o desfoque a cada quadro; somado ao grão e às peças de vidro
 * flutuando, a landing piscava em notebook. Parados, desenham uma vez.
 */
function FachosDeLuz() {
  const facho =
    'pointer-events-none absolute top-0 -z-10 h-[1500px] origin-top -translate-y-80 rounded-[50%] blur-[42px]'
  return (
    <div aria-hidden>
      <span
        className={`${facho} left-[58%] w-90 rotate-[-19deg] bg-[linear-gradient(180deg,rgba(210,251,99,0.34)_0%,rgba(188,242,63,0.09)_42%,rgba(0,0,0,0)_82%)]`}
      />
      <span
        className={`${facho} left-[84%] w-80 rotate-[20deg] bg-[linear-gradient(180deg,rgba(169,139,255,0.36)_0%,rgba(110,58,232,0.12)_42%,rgba(0,0,0,0)_82%)]`}
      />
      {/*
        O grão de impressão. Era um <svg> com feTurbulence AO VIVO cobrindo a
        seção inteira: qualquer coisa que se mexesse por cima obrigava o filtro a
        ser recalculado. Como imagem de fundo, o navegador gera o ruído uma vez e
        repete o ladrilho.
      */}
      <span
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.06]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  )
}
