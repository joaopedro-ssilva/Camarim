import type { ReactNode } from 'react'
import { IconeConfere } from '@/components/ui/icones'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { cn } from '@/lib/ui'
import { Acende, CONTEINER_DO_SITE, Sobrancelha } from './basicos'

/*
 * As duas seções CLARAS do meio da página. Elas moram dentro de uma folha com
 * `data-tema="claro"` (page.tsx), e os pedaços do sistema desenhados nelas são
 * painéis ESCUROS com o próprio `data-tema`: o produto é noturno, e a captura
 * dele num fundo claro se lê como "tela do app", não como enfeite.
 */

/** "Como funciona": os quatro passos de uma festa, cada um com o pedaço do app. */
export function ComoFunciona() {
  return (
    <section id="como-funciona" className={`${CONTEINER_DO_SITE} flex scroll-mt-24 flex-col gap-12 pt-24 sm:pt-28`}>
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:gap-12">
        <div className="flex flex-col gap-5">
          <Sobrancelha>Como funciona</Sobrancelha>
          <h2 className="site-titulo max-w-190 text-tinta-forte">
            Da festa criada
            <br />
            <Acende>ao caixa fechado.</Acende>
          </h2>
        </div>
        <p className="max-w-95 text-pretty text-lg leading-relaxed text-tinta2">
          Quatro passos, na ordem em que a festa acontece. Nenhuma fórmula para montar.
        </p>
      </div>

      <ol className="grid gap-x-5 gap-y-10 md:grid-cols-2 lg:grid-cols-4">
        <Passo
          numero="1"
          titulo="Crie a festa"
          texto="Nome, data, casa e capacidade. Ou duplique a edição anterior e mude só o que mudou."
        >
          <div className="flex w-full flex-col gap-2.5">
            <span className="flex items-center gap-3 rounded-[12px] border border-white/8 bg-white/4 px-3 py-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-violeta-suave text-xs font-bold text-violeta">
                SB
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold text-tinta-forte">Sexta Baile · edição 15</span>
                <span className="text-xs text-tinta3">sex 14.11 · 800 lugares</span>
              </span>
            </span>
            <span className="flex items-center justify-between gap-3 rounded-[12px] border border-acento-borda bg-acento-suave px-3 py-2">
              <span className="text-xs font-semibold text-acento">Duplicar da edição 14</span>
              <span className="text-2xs text-tinta2">32 custos copiados</span>
            </span>
          </div>
        </Passo>

        <Passo
          numero="2"
          titulo="Lance custos e receitas"
          texto="Cachê, estrutura, bar, ingresso. Cada linha com o previsto e o valor final, lado a lado."
        >
          <div className="flex w-full flex-col text-xs">
            <span className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-2 px-1 pb-2 text-2xs font-semibold uppercase tracking-[0.1em] text-tinta3">
              <span>Custo</span>
              <span className="text-right">Previsto</span>
              <span className="text-right">Final</span>
            </span>
            {[
              ['Cachê DJ', '3.500', '3.500'],
              ['Estrutura', '18.500', '17.900'],
              ['Segurança', '7.800', '—'],
            ].map(([nome, previsto, final]) => (
              <span
                key={nome}
                className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] gap-2 border-t border-white/6 px-1 py-2"
              >
                <span className="truncate text-tinta">{nome}</span>
                <span className="num text-right text-[var(--valor-previsto)]">{previsto}</span>
                <span className={cn('num text-right', final === '—' ? 'text-tinta4' : 'text-tinta-forte')}>
                  {final}
                </span>
              </span>
            ))}
          </div>
        </Passo>

        <Passo
          numero="3"
          titulo="Pague em dia"
          texto="Uma fila com o que vence em todas as festas. Pagou? Um toque e a conta sai da lista."
        >
          <div className="flex w-full flex-col gap-2">
            <LinhaDeConta nome="Cachê convidada" valor="R$ 3.500">
              <span className="animate-[site-pulso-ambar_1.8s_ease-out_infinite] rounded-full border border-atencao-borda bg-atencao-suave px-2 py-0.5 text-2xs font-bold text-atencao">
                amanhã
              </span>
            </LinhaDeConta>
            <LinhaDeConta nome="Estrutura" valor="R$ 17.900">
              <span className="grid h-6 w-14">
                <span className="vidro-fino grid place-items-center rounded-[8px] text-2xs font-semibold text-tinta [grid-area:1/1]">
                  Pagar
                </span>
                <span className="inline-flex ao-entrar animate-[site-subir_0.6s_cubic-bezier(.2,.8,.2,1)_1.6s_both] items-center justify-center gap-1 rounded-[8px] bg-acento text-2xs font-bold text-sobre-acento [grid-area:1/1]">
                  <IconeConfere className="size-3" />
                  Pago
                </span>
              </span>
            </LinhaDeConta>
            <LinhaDeConta nome="Segurança" valor="R$ 7.800">
              <span className="rounded-full border border-critico-borda bg-critico-suave px-2 py-0.5 text-2xs font-bold text-critico">
                vencida
              </span>
            </LinhaDeConta>
          </div>
        </Passo>

        <Passo
          numero="4"
          titulo="Veja o resultado"
          texto="Quanto a festa deu de verdade, quantos pagantes faltavam para empatar e como ela foi perto das outras."
        >
          <div className="flex w-full flex-col gap-3.5">
            <BarraComparada rotulo="Previsto" valor="R$ 9.800,00" largura="w-[76%]" apurado={false} />
            <BarraComparada rotulo="Apurado" valor="R$ 12.881,80" largura="w-full" apurado />
            <span className="self-start rounded-full border border-acento-borda bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">
              31% acima do previsto
            </span>
          </div>
        </Passo>
      </ol>
    </section>
  )
}

function Passo({
  numero,
  titulo,
  texto,
  children,
}: {
  numero: string
  titulo: string
  texto: string
  children: ReactNode
}) {
  return (
    <li className="flex flex-col gap-5">
      <PainelEscuro className="h-50 p-4.5">{children}</PainelEscuro>
      <div className="flex flex-col gap-2 px-1">
        <span className="flex items-center gap-3">
          <span className="grid size-7 place-items-center rounded-full bg-tinta-forte text-xs font-bold text-fundo">
            {numero}
          </span>
          <h3 className="text-xl font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h3>
        </span>
        <p className="text-pretty text-md leading-relaxed text-tinta2">{texto}</p>
      </div>
    </li>
  )
}

/** Um pedaço do app, escuro, dentro da folha clara. */
function PainelEscuro({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden
      data-tema="escuro"
      className={cn(
        'grid place-items-center overflow-hidden rounded-[22px] bg-[#0b0a11] bg-[image:radial-gradient(260px_180px_at_15%_0%,rgba(188,242,63,0.13)_0%,rgba(188,242,63,0)_70%),radial-gradient(300px_220px_at_95%_100%,rgba(110,58,232,0.32)_0%,rgba(110,58,232,0)_72%)] text-tinta shadow-[0_30px_60px_-34px_rgba(20,16,40,0.55)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

function LinhaDeConta({ nome, valor, children }: { nome: string; valor: string; children: ReactNode }) {
  return (
    <span className="flex h-10 items-center gap-2.5 rounded-[11px] border border-white/7 bg-white/4 px-3">
      <span className="flex-1 truncate text-xs text-tinta">{nome}</span>
      {children}
      <span className="num text-xs font-semibold text-tinta-forte">{valor}</span>
    </span>
  )
}

function BarraComparada({
  rotulo,
  valor,
  largura,
  apurado,
}: {
  rotulo: string
  valor: string
  largura: string
  apurado: boolean
}) {
  return (
    <span className="flex flex-col gap-1.75">
      <span className="flex justify-between text-xs text-tinta2">
        <span>{rotulo}</span>
        <span className={cn('num font-semibold', apurado ? 'text-[var(--valor-apurado)]' : 'text-[var(--valor-previsto)]')}>
          {valor}
        </span>
      </span>
      <span className="block h-3 rounded-full bg-white/7">
        <span
          className={cn(
            'block h-3 origin-left rounded-full',
            largura,
            apurado
              ? 'ao-entrar animate-[site-brotar-x_1.4s_cubic-bezier(.2,.8,.2,1)_both] bg-[linear-gradient(90deg,#9fd424,#ddff7a)] shadow-[0_0_16px_rgba(188,242,63,0.5)]'
              : 'bg-[linear-gradient(90deg,#6e3ae8,#8b5cff)]',
          )}
        />
      </span>
    </span>
  )
}

/** O que mais vem junto, em fichas: recurso real que não ganhou cartão. */
const TAMBEM = [
  'Cronograma de divulgação',
  'Vendas de camarote e lista',
  'Equipe com acesso próprio',
  'Resumo da festa em uma página',
  'Exportar em CSV',
  'Cadastro de pessoas e locais',
]

/**
 * "Recursos": um mosaico de cinco cartões com número grande — o desenho pede
 * que cada cartão responda uma pergunta de produtor numa olhada —, e as fichas
 * do que mais vem junto embaixo.
 */
export function Recursos() {
  return (
    <section id="recursos" className={`${CONTEINER_DO_SITE} flex scroll-mt-24 flex-col gap-12 pb-24 pt-28 sm:pb-32 sm:pt-36`}>
      <div className="flex flex-col gap-5">
        <Sobrancelha>Recursos</Sobrancelha>
        <h2 className="site-titulo max-w-215 text-tinta-forte">
          Tudo que a planilha fazia. <Acende>Menos o que te atrapalha.</Acende>
        </h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-12 lg:grid-rows-[minmax(17rem,auto)_minmax(17rem,auto)]">
        {/* Ponto de equilíbrio: o cartão escuro, o maior, com o número em lima. */}
        <article
          data-tema="escuro"
          className="flex flex-col gap-5 overflow-hidden rounded-[26px] bg-[#0b0a11] bg-[image:radial-gradient(420px_300px_at_100%_0%,rgba(110,58,232,0.36)_0%,rgba(110,58,232,0)_70%),radial-gradient(380px_260px_at_0%_100%,rgba(188,242,63,0.16)_0%,rgba(188,242,63,0)_70%)] p-7 text-tinta md:col-span-2 lg:col-span-5 lg:row-span-2"
        >
          <span className="flex flex-col gap-2">
            <h3 className="text-xl font-semibold tracking-[-0.01em] text-tinta-forte">Ponto de equilíbrio</h3>
            <p className="max-w-90 text-pretty text-md leading-relaxed text-tinta3">
              Quantos ingressos faltam para a festa se pagar — com a conta à mostra, não no chute.
            </p>
          </span>
          <div aria-hidden className="mt-auto flex flex-col gap-4">
            <span className="flex flex-wrap items-end gap-3">
              <span className="site-numero num text-acento [text-shadow:0_0_40px_rgba(188,242,63,0.35)]">964</span>
              <span className="pb-2 text-md leading-snug text-tinta2">
                pagantes
                <span className="block text-sm text-tinta3">para zerar a conta</span>
              </span>
            </span>
            <div className="grid h-3.5">
              <span className="rounded-full bg-white/8 [grid-area:1/1]" />
              <span className="w-[80.3%] origin-left ao-entrar animate-[site-brotar-x_1.4s_cubic-bezier(.2,.8,.2,1)_both] rounded-full bg-[linear-gradient(90deg,rgba(110,58,232,0.45),#8b5cff)] [grid-area:1/1]" />
              <span className="relative ml-[75%] h-6.5 w-0.5 self-center rounded-full bg-acento shadow-[0_0_12px_rgba(188,242,63,0.9)] [grid-area:1/1]" />
            </div>
            <span className="num flex justify-between text-xs text-tinta3">
              <span>0</span>
              <span className="text-acento">bilheteria prevista · 900</span>
              <span>1.200 lugares</span>
            </span>
            <span className="rounded-[12px] border border-white/7 bg-black/30 px-3.5 py-2.5 font-mono text-xs text-tinta3">
              106.400 ÷ (120 × (1 − 8%)) = 963,8 → 964
            </span>
          </div>
        </article>

        {/* Contas a pagar: o cartão lima, a urgência do dia. */}
        <article className="flex flex-col gap-4 rounded-[26px] bg-[linear-gradient(160deg,#ddff7a_0%,#bcf23f_60%,#a8df2c_100%)] p-7 text-[#07060b] lg:col-span-4">
          <span className="flex flex-col gap-1.5">
            <h3 className="text-xl font-semibold tracking-[-0.01em]">Contas a pagar</h3>
            <p className="text-pretty text-md leading-relaxed text-[#07060b]/70">
              Tudo que vence, de todas as festas, numa fila só.
            </p>
          </span>
          <span aria-hidden className="mt-auto flex flex-col gap-1">
            <span className="cifra num text-3xl leading-none">R$ 24.300</span>
            <span className="text-sm font-medium text-[#07060b]/65">em aberto · 2 vencem esta semana</span>
          </span>
        </article>

        <CartaoClaro
          titulo="Duplicar festa"
          texto="A edição 15 nasce da 14, com custos e receitas copiados."
          className="lg:col-span-3"
        >
          <span className="flex items-center gap-2">
            <Emblema sigla="14" />
            <span className="h-0.5 flex-1 animate-[site-fluxo_0.9s_linear_infinite] bg-[repeating-linear-gradient(90deg,#7ba617_0_8px,transparent_8px_14px)] bg-[length:28px_2px]" />
            <Emblema sigla="15" novo />
          </span>
        </CartaoClaro>

        <CartaoClaro
          titulo="Comparativo"
          texto="Todas as festas lado a lado, da que mais deu à que menos deu."
          className="lg:col-span-4"
        >
          <GraficoDoComparativo />
        </CartaoClaro>

        <CartaoClaro titulo="Mensal" texto="O mês fechado, já com aluguel e equipe fixa." className="lg:col-span-3">
          <span className="flex flex-col gap-1">
            <span className="cifra num text-2xl text-[var(--valor-apurado)]">R$ 130.598</span>
            <span className="text-sm text-tinta3">sobrou em outubro</span>
          </span>
        </CartaoClaro>
      </div>

      <div className="flex flex-col gap-4">
        <span className="text-md font-semibold text-tinta-forte">E ainda</span>
        <ul className="flex flex-wrap gap-2.5">
          {TAMBEM.map((item) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-full border border-linha bg-elevado px-4 py-2.5 text-base font-medium text-tinta"
            >
              <IconeConfere className="size-3.5 text-[var(--valor-apurado)]" />
              {item}
            </li>
          ))}
        </ul>
        <p className="max-w-170 text-pretty text-md leading-relaxed text-tinta2">
          Faz uma festa por mês? Desligue o que não usa: o {NOME_DO_PRODUTO} pergunta como você
          trabalha no primeiro acesso e mostra só as telas que fazem sentido.
        </p>
      </div>
    </section>
  )
}

function CartaoClaro({
  titulo,
  texto,
  className,
  children,
}: {
  titulo: string
  texto: string
  className?: string
  children: ReactNode
}) {
  return (
    <article
      className={cn(
        'flex flex-col gap-4 rounded-[26px] border border-linha bg-elevado p-7 shadow-[0_24px_50px_-36px_rgba(20,16,40,0.4)]',
        className,
      )}
    >
      <span className="flex flex-col gap-1.5">
        <h3 className="text-xl font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h3>
        <p className="text-pretty text-md leading-relaxed text-tinta2">{texto}</p>
      </span>
      <div aria-hidden className="mt-auto">
        {children}
      </div>
    </article>
  )
}

function Emblema({ sigla, novo = false }: { sigla: string; novo?: boolean }) {
  return (
    <span
      className={cn(
        'grid size-12 shrink-0 place-items-center rounded-[14px] text-sm font-bold',
        novo ? 'bg-acento text-sobre-acento shadow-[0_10px_24px_-10px_rgba(123,166,23,0.8)]' : 'bg-realce text-tinta2',
      )}
    >
      {sigla}
    </span>
  )
}

/** As barras do comparativo: oito festas, lima apurado, violeta previsto, uma em prejuízo. */
function GraficoDoComparativo() {
  const barras: Array<[number, 'apurado' | 'previsto']> = [
    [84, 'apurado'], [66, 'apurado'], [48, 'apurado'], [40, 'previsto'],
    [30, 'apurado'], [22, 'previsto'], [14, 'apurado'],
  ]
  return (
    <div className="flex flex-col">
      <div className="flex h-21 items-end gap-2">
        {barras.map(([altura, serie], indice) => (
          <span
            key={indice}
            className={cn(
              'flex-1 origin-bottom ao-entrar animate-[site-brotar-y_1.2s_cubic-bezier(.2,.8,.2,1)_both] rounded-[5px_5px_2px_2px]',
              serie === 'apurado'
                ? 'bg-[linear-gradient(180deg,#bcf23f_0%,#7ba617_100%)]'
                : 'bg-[linear-gradient(180deg,#a98bff_0%,#6e3ae8_100%)]',
            )}
            style={{ height: `${altura}px`, animationDelay: `${indice * 0.1}s` }}
          />
        ))}
        <span className="flex-1" />
      </div>
      <span className="h-px bg-linha-forte" />
      <div className="flex h-3 gap-2">
        {barras.map((_, indice) => (
          <span key={indice} className="flex-1" />
        ))}
        <span className="h-2.5 flex-1 origin-top ao-entrar animate-[site-brotar-y_1.2s_cubic-bezier(.2,.8,.2,1)_0.8s_both] rounded-[2px_2px_5px_5px] bg-[linear-gradient(180deg,#c8183d_0%,#ff7a92_100%)]" />
      </div>
    </div>
  )
}
