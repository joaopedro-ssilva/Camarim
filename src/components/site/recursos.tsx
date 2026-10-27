import type { ReactNode } from 'react'
import { IconeConfere, IconeMais } from '@/components/ui/icones'
import { cn } from '@/lib/ui'
import { Acende, CartaoDoSite, CartazPequeno, CONTEINER_DO_SITE, Sobrancelha } from './basicos'

/** "Como funciona": três passos, com uma trilha tracejada correndo entre eles. */
export function ComoFunciona() {
  return (
    <section id="como-funciona" className={`${CONTEINER_DO_SITE} flex scroll-mt-6 flex-col gap-12 pt-28 sm:pt-32.5`}>
      <div className="flex flex-col gap-5.5">
        <Sobrancelha>Como funciona</Sobrancelha>
        <h2 className="site-titulo max-w-225 text-tinta-forte">
          Do primeiro cachê <Acende>ao caixa fechado.</Acende>
        </h2>
      </div>

      {/* A trilha só existe com os três passos lado a lado. */}
      <div aria-hidden className="hidden h-7 grid-cols-3 items-center md:grid">
        <span
          className="col-span-3 row-start-1 mx-[16.6%] h-0.5 animate-[site-fluxo_1.4s_linear_infinite]"
          style={{
            backgroundImage: 'repeating-linear-gradient(90deg, rgba(188,242,63,0.7) 0 12px, transparent 12px 24px)',
            backgroundSize: '48px 2px',
          }}
        />
        {[1, 2, 3].map((passo) => (
          <span
            key={passo}
            className="row-start-1 grid size-7 place-items-center justify-self-center rounded-full border-2 border-acento bg-[#07060b] text-xs font-bold text-acento shadow-[0_0_16px_rgba(188,242,63,0.5)]"
            style={{ gridColumn: passo }}
          >
            {passo}
          </span>
        ))}
      </div>

      <ol className="grid gap-10 md:-mt-5 md:grid-cols-3 md:gap-6">
        <Passo
          numero="01"
          titulo="Monte o orçamento"
          texto="Custos por categoria, receitas previstas e imposto. O resultado previsto aparece na hora — com a conta à mostra."
        >
          <div className="vidro flex w-full flex-col gap-2.25 rounded-[16px] px-4.5 py-4">
            <LinhaDeConta rotulo="Receita prevista" valor="R$ 237.000,00" />
            <LinhaDeConta rotulo="− Custos previstos" valor="R$ 106.400,00" />
            <LinhaDeConta rotulo="− Imposto · 8%" valor="R$ 18.960,00" />
            <span className="my-0.5 h-px bg-white/12" />
            <span className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-semibold text-[var(--valor-previsto)]">= Resultado previsto</span>
              <span className="num animate-[site-brilhar_3s_ease-in-out_infinite] text-xl font-bold text-[var(--valor-previsto)] [text-shadow:0_0_18px_rgba(169,139,255,0.6)]">
                R$ 111.640,00
              </span>
            </span>
          </div>
        </Passo>

        <Passo
          numero="02"
          titulo="Toque a festa"
          texto="Contas a pagar com vencimento e comprovante, vendas feitas fora da bilheteria e o cronograma de divulgação."
        >
          <div className="flex w-full flex-col gap-2">
            <LinhaDeFesta nome="headliner nacional" valor="R$ 24.000">
              <span className="grid h-6.5 w-15">
                <span className="vidro-fino grid place-items-center rounded-[8px] text-xs font-semibold text-tinta [grid-area:1/1]">
                  Pagar
                </span>
                <span className="inline-flex animate-[site-marcar_4s_ease-in-out_infinite_both] items-center justify-center gap-1 rounded-[8px] bg-acento text-xs font-bold text-sobre-acento [grid-area:1/1]">
                  <IconeConfere className="size-3" />
                  Pago
                </span>
              </span>
            </LinhaDeFesta>
            <LinhaDeFesta nome="estrutura completa" valor="R$ 18.500">
              <SeloAmanha />
            </LinhaDeFesta>
            <LinhaDeFesta nome="camarote para 4 + combo" valor="R$ 2.400">
              <span className="text-xs font-bold text-acento">→ receita</span>
            </LinhaDeFesta>
          </div>
        </Passo>

        <Passo
          numero="03"
          titulo="Feche o caixa"
          texto="O que era orçado vira apurado. Você vê na hora se a festa bateu a meta — e compara com as anteriores."
        >
          <div className="vidro flex w-full flex-col gap-3.5 rounded-[16px] p-4.5">
            <BarraComparada rotulo="Previsto" valor="R$ 9.800,00" largura="w-[76%]" apurado={false} />
            <BarraComparada rotulo="Apurado" valor="R$ 12.881,80" largura="w-full" apurado />
            <span className="self-start rounded-full border border-acento-borda bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">
              31% acima do orçado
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
      <div
        aria-hidden
        className="grid h-53.5 place-items-center overflow-hidden rounded-[22px] border border-[#1d1b28] bg-[radial-gradient(280px_200px_at_20%_0%,rgba(188,242,63,0.12)_0%,rgba(188,242,63,0)_70%),radial-gradient(320px_240px_at_90%_100%,rgba(110,58,232,0.30)_0%,rgba(110,58,232,0)_72%),#0b0a11] p-4.5"
      >
        {children}
      </div>
      <div className="flex flex-col gap-2.5 px-1.5">
        <span className="site-sobrancelha !tracking-[0.18em] text-acento">Passo {numero}</span>
        <h3 className="site-titulo-passo text-tinta-forte">{titulo}</h3>
        <p className="text-pretty text-md leading-relaxed text-tinta3">{texto}</p>
      </div>
    </li>
  )
}

function LinhaDeConta({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <span className="flex justify-between gap-4 text-sm text-tinta2">
      <span>{rotulo}</span>
      <span className="num font-medium text-tinta">{valor}</span>
    </span>
  )
}

function LinhaDeFesta({ nome, valor, children }: { nome: string; valor: string; children: ReactNode }) {
  return (
    <span className="flex h-10 items-center gap-2.5 rounded-[11px] border border-white/7 bg-white/4 px-3">
      <span className="flex-1 truncate text-xs text-tinta">{nome}</span>
      <span className="num text-xs font-semibold text-tinta-forte">{valor}</span>
      {children}
    </span>
  )
}

function SeloAmanha() {
  return (
    <span className="animate-[site-pulso-ambar_1.8s_ease-out_infinite] rounded-full border border-atencao-borda bg-atencao-suave px-2 py-0.5 text-2xs font-bold text-atencao">
      amanhã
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
              ? 'animate-[site-crescer-x_5s_cubic-bezier(.2,.8,.2,1)_infinite_both] bg-[linear-gradient(90deg,#9fd424,#ddff7a)] shadow-[0_0_16px_rgba(188,242,63,0.5)]'
              : 'bg-[linear-gradient(90deg,#6e3ae8,#8b5cff)]',
          )}
        />
      </span>
    </span>
  )
}

/**
 * "Recursos": mosaico de oito cartões em grade de 12 colunas, cada um com um
 * pedaço do app desenhado. No celular vira uma coluna só, na mesma ordem.
 */
export function Recursos() {
  return (
    <section id="recursos" className={`${CONTEINER_DO_SITE} flex scroll-mt-6 flex-col gap-13 pt-28 sm:pt-32.5`}>
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end lg:gap-12">
        <div className="flex flex-col gap-5.5">
          <Sobrancelha>Recursos</Sobrancelha>
          <h2 className="site-titulo max-w-205 text-tinta-forte">
            Tudo que uma produtora precisa <Acende>para fechar a conta.</Acende>
          </h2>
        </div>
        <p className="max-w-95 text-pretty text-lg leading-relaxed text-tinta2">
          Feito a partir do jeito que festa funciona: série, edição, casa, line-up, camarote, lista de
          promoter.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:grid-rows-[25rem_20.625rem_16.875rem]">
        <Recurso
          titulo="Ponto de equilíbrio"
          texto="Quantos pagantes faltam para a festa se pagar — com a conta à mostra, não num chute."
          brilho="110,58,232"
          className="lg:col-span-7"
        >
          <div className="flex flex-col gap-3.5">
            <span className="flex flex-wrap items-baseline gap-3.5">
              <span className="site-numero num text-tinta-forte">964</span>
              <span className="text-md text-tinta2">
                pagantes para zerar
                <span className="block text-sm text-tinta3">80% da capacidade de 1.200</span>
              </span>
            </span>
            <div className="grid h-3.5">
              <span className="rounded-full bg-white/7 shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] [grid-area:1/1]" />
              <span className="w-[80.3%] origin-left animate-[site-crescer-x_6s_cubic-bezier(.2,.8,.2,1)_infinite_both] rounded-full bg-[linear-gradient(90deg,rgba(110,58,232,0.45),#8b5cff)] [grid-area:1/1]" />
              <span className="relative ml-[75%] h-6.5 w-0.5 self-center rounded-full bg-acento shadow-[0_0_12px_rgba(188,242,63,0.9)] [grid-area:1/1]" />
            </div>
            <span className="num flex justify-between text-xs text-tinta3">
              <span>0</span>
              <span className="text-acento">bilheteria prevista · 900</span>
              <span>1.200 lugares</span>
            </span>
            <span className="rounded-[10px] border border-white/6 bg-[rgba(7,6,11,0.5)] px-3 py-2.5 font-mono text-xs text-tinta3">
              106.400 ÷ (120 × (1 − 8%)) = 963,8 → 964
            </span>
          </div>
        </Recurso>

        <Recurso
          titulo="Comparativo entre festas"
          texto="Todas as edições lado a lado, ordenadas por resultado. Previsto, apurado e prejuízo em cores diferentes."
          brilho="188,242,63"
          className="lg:col-span-5"
        >
          <GraficoDoComparativo />
        </Recurso>

        <Recurso
          titulo="Cada festa, um cartaz"
          texto="Foto, data e cor da série. A lista de eventos parece a programação da casa — e não uma tabela."
          brilho="255,77,109"
          className="lg:col-span-5"
        >
          <div className="flex h-45 items-end justify-center">
            <span className="-mr-9 -rotate-8">
              <CartazPequeno cor="ambar" data="SÁB 26.09" serie="Pagode da" edicao="Praia" semente="recursos-1" className="h-41.5 w-31.5 animate-[site-flutuar_6s_ease-in-out_-1s_infinite]" />
            </span>
            <span className="relative z-10">
              <CartazPequeno cor="violeta" data="HOJE · 19.09" serie="Festival" edicao="de Rap" semente="recursos-2" className="h-44.5 w-34 animate-[site-flutuar_6s_ease-in-out_-3s_infinite]" />
            </span>
            <span className="-ml-9 rotate-8">
              <CartazPequeno cor="rosa" data="SÁB 03.10" serie="Baile da" edicao="Orla" semente="recursos-3" className="h-41.5 w-31.5 animate-[site-flutuar_6s_ease-in-out_-4.5s_infinite]" />
            </span>
          </div>
        </Recurso>

        <Recurso
          titulo="Contas a pagar"
          texto="Agrupadas por vencimento, com aviso do que vence amanhã e do que já venceu."
          brilho="255,194,75"
          className="lg:col-span-4"
        >
          <div className="flex flex-col gap-2">
            <LinhaDeConta2 nome="cachê convidada" valor="R$ 3.500">
              <SeloAmanha />
            </LinhaDeConta2>
            <LinhaDeConta2 nome="segurança e brigada" valor="R$ 7.800">
              <span className="rounded-full border border-critico-borda bg-critico-suave px-2 py-0.5 text-2xs font-bold text-critico">
                vencida
              </span>
            </LinhaDeConta2>
            <LinhaDeConta2 nome="carga dobrada" valor="R$ 13.400">
              <span className="inline-flex items-center gap-1 text-2xs font-bold text-acento">
                <IconeConfere className="size-3" />
                paga
              </span>
            </LinhaDeConta2>
          </div>
        </Recurso>

        <Recurso titulo="Mensal" texto="O que sobra depois dos custos fixos." brilho="188,242,63" className="lg:col-span-3">
          <div className="flex flex-col gap-3">
            <span className="cifra num text-2xl text-[var(--valor-apurado)]">R$ 130.598</span>
            <div className="flex h-21 items-end gap-1">
              {[18, 13, 25, 10, 16, 19, 12, 22, 26, 80, 26].map((altura, indice) => (
                <span
                  key={indice}
                  className="flex-1 origin-bottom animate-[site-crescer_6s_cubic-bezier(.2,.8,.2,1)_infinite_both] rounded-[3px_3px_1px_1px] bg-white/10"
                  style={{ height: `${altura}px`, animationDelay: `${indice * 0.07}s` }}
                />
              ))}
              <span
                className="flex-1 origin-bottom animate-[site-crescer_6s_cubic-bezier(.2,.8,.2,1)_infinite_both] rounded-[3px_3px_1px_1px] bg-[linear-gradient(180deg,#ddff7a,#a8df2c)]"
                style={{ height: '61px', animationDelay: '0.77s' }}
              />
            </div>
          </div>
        </Recurso>

        <Recurso
          titulo="Vendas externas"
          texto="Camarote por lista, combo no pix: registrou, entrou na receita."
          brilho="188,242,63"
          className="lg:col-span-4"
        >
          <div className="flex items-center gap-3">
            <span className="vidro flex flex-1 flex-col gap-1 rounded-[14px] px-3.5 py-3">
              <span className="text-xs font-semibold text-tinta-forte">Camarote para 4 + combo</span>
              <span className="text-2xs text-tinta2">lista de promoter · pix</span>
              <span className="num text-md font-bold text-tinta-forte">R$ 2.400,00</span>
            </span>
            <span className="h-0.5 w-11 shrink-0 animate-[site-fluxo_0.8s_linear_infinite] bg-[repeating-linear-gradient(90deg,#bcf23f_0_8px,transparent_8px_14px)] bg-[length:28px_2px]" />
            <span className="flex flex-col gap-0.75 rounded-[14px] border border-acento/35 bg-acento/10 px-3.5 py-3">
              <span className="text-2xs font-bold tracking-[0.12em] text-acento">RECEITA</span>
              <span className="num text-lg font-bold text-[var(--valor-apurado)]">+2.400</span>
            </span>
          </div>
        </Recurso>

        <Recurso
          titulo="Divulgação"
          texto="A janela de posts até o dia da festa, num calendário."
          brilho="110,58,232"
          className="lg:col-span-4"
        >
          <div className="grid grid-cols-7 gap-1.25">
            {Array.from({ length: 14 }, (_, indice) => {
              const dia = indice + 1
              const naJanela = dia >= 3 && dia <= 11
              const festa = dia === 12
              const hoje = dia === 7
              return (
                <span
                  key={dia}
                  className={cn(
                    'flex h-9.5 flex-col justify-between rounded-[8px] border px-1.5 py-1',
                    festa
                      ? 'border-critico-borda bg-critico-suave'
                      : naJanela
                        ? 'border-white/5 bg-violeta-suave'
                        : 'border-white/5 bg-white/3',
                    hoje && 'animate-[site-pulso-lima_2s_ease-out_infinite] border-dashed border-acento/70',
                  )}
                >
                  <span className={cn('num text-2xs leading-none', naJanela || festa ? 'text-tinta-forte' : 'text-tinta3')}>
                    {dia}
                  </span>
                  {hoje ? <IconeMais className="size-2.5 text-acento" /> : null}
                  {festa ? <span className="text-2xs font-bold leading-none text-critico">FESTA</span> : null}
                </span>
              )
            })}
          </div>
        </Recurso>

        <Recurso
          titulo="Equipe"
          texto="Sócios e equipe com o próprio acesso. Acabou a planilha no WhatsApp."
          brilho="188,242,63"
          className="lg:col-span-4"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="flex pl-2.5">
              {[
                ['DE', 'text-acento'],
                ['JP', 'text-atencao'],
                ['LT', 'text-violeta'],
              ].map(([sigla, cor]) => (
                <span
                  key={sigla}
                  className={cn(
                    '-ml-2.5 grid size-10.5 place-items-center rounded-full border-2 border-[#0c0b12] bg-realce text-xs font-bold',
                    cor,
                  )}
                >
                  {sigla}
                </span>
              ))}
              <span className="-ml-2.5 grid size-10.5 place-items-center rounded-full border-2 border-dashed border-tinta4 text-tinta3">
                <IconeMais className="size-4" />
              </span>
            </span>
            <span className="vidro-fino inline-flex h-9.5 items-center rounded-[11px] px-3.5 text-xs font-semibold text-tinta">
              Convidar
            </span>
          </div>
        </Recurso>
      </div>
    </section>
  )
}

function Recurso({
  titulo,
  texto,
  brilho,
  className,
  children,
}: {
  titulo: string
  texto: string
  brilho: string
  className?: string
  children: ReactNode
}) {
  return (
    <CartaoDoSite brilho={brilho} className={cn('flex flex-col gap-2.5 px-6.5 pb-6 pt-6.5', className)}>
      <h3 className="text-xl font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h3>
      <p className="max-w-130 text-pretty text-base leading-normal text-tinta3">{texto}</p>
      <div aria-hidden className="mt-2 flex min-h-0 flex-1 flex-col justify-end">
        {children}
      </div>
    </CartaoDoSite>
  )
}

function LinhaDeConta2({ nome, valor, children }: { nome: string; valor: string; children: ReactNode }) {
  return (
    <span className="flex h-11 items-center gap-2.5 rounded-[12px] border border-white/7 bg-white/[0.035] px-3">
      <span className="flex-1 truncate text-xs text-tinta">{nome}</span>
      {children}
      <span className="num text-xs font-semibold text-tinta-forte">{valor}</span>
    </span>
  )
}

/** As barras do comparativo: nove festas, lima apurado, violeta orçado, uma em prejuízo. */
function GraficoDoComparativo() {
  const barras: Array<[number, 'apurado' | 'orcado']> = [
    [150, 'apurado'], [114, 'apurado'], [45, 'apurado'], [42, 'apurado'], [39, 'orcado'],
    [15, 'apurado'], [12, 'orcado'], [10, 'apurado'], [8, 'apurado'],
  ]
  return (
    <div className="flex flex-col">
      <div className="flex h-37.5 items-end gap-2.5">
        {barras.map(([altura, serie], indice) => (
          <span
            key={indice}
            className={cn(
              'flex-1 origin-bottom animate-[site-crescer_6s_cubic-bezier(.2,.8,.2,1)_infinite_both] rounded-[6px_6px_2px_2px]',
              serie === 'apurado'
                ? 'bg-[linear-gradient(180deg,#d2fb63_0%,#7ba617_100%)]'
                : 'bg-[linear-gradient(180deg,#a98bff_0%,#4e24ae_100%)]',
            )}
            style={{ height: `${altura}px`, animationDelay: `${indice * 0.1}s` }}
          />
        ))}
        <span className="flex-1" />
      </div>
      <span className="h-px bg-white/16" />
      <div className="flex h-3.5 gap-2.5">
        {barras.map((_, indice) => (
          <span key={indice} className="flex-1" />
        ))}
        <span className="h-3 flex-1 origin-top animate-[site-crescer_6s_cubic-bezier(.2,.8,.2,1)_0.9s_infinite_both] rounded-[2px_2px_6px_6px] bg-[linear-gradient(180deg,#e0264b_0%,#ff7a92_100%)]" />
      </div>
      <span className="mt-2.5 flex gap-4 text-xs text-tinta2">
        <Legenda cor="bg-acento">apurado</Legenda>
        <Legenda cor="bg-[#8b5cff]">previsto</Legenda>
        <Legenda cor="bg-[#ff4d6d]">prejuízo</Legenda>
      </span>
    </div>
  )
}

function Legenda({ cor, children }: { cor: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('size-2 rounded-[3px]', cor)} />
      {children}
    </span>
  )
}
