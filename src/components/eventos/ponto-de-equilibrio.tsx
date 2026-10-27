'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { Valor, Vidro } from '@/components/ui/basicos'
import { Campo, EntradaValor } from '@/components/ui/campo'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import { IconeAlerta, IconeConfere } from '@/components/ui/icones'
import { Interruptor } from '@/components/ui/interruptor'
import {
  aplicarBps,
  centavosDeTexto,
  formatarBRL,
  formatarPercentual,
  formatarValor,
  subtrair,
  textoDeCentavos,
  type Centavos,
} from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import type { CustoVisivel } from '@/modules/custos/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import {
  calcularPontoDeEquilibrio,
  custoFixo,
  somaDosPercentuais,
  type LinhaDeCusto,
} from '@/modules/relatorios/domain/calculos'

/**
 * Simulador de ponto de equilíbrio (design system, "Evento · Ponto de
 * equilíbrio").
 *
 * "Mexa nos números e o equilíbrio muda na hora": ticket médio e o interruptor
 * de outras receitas recalculam NO CLIENTE, com `calcularPontoDeEquilibrio` —
 * a mesma função pura do servidor. Cada tecla refaz a conta em memória.
 *
 * Por padrão a pergunta é a mais dura: quantos pagantes para zerar SÓ COM
 * BILHETERIA. Ligar "Contar outras receitas" abate bar, camarote e patrocínio
 * do custo antes — e às vezes a festa se paga antes do primeiro ingresso.
 *
 * O custo fixo e os percentuais vêm das linhas VIVAS de custo: editar um cachê
 * na aba ao lado move o equilíbrio aqui, no mesmo quadro.
 */
export function PontoDeEquilibrio({
  custos,
  receitas,
  impostoBps,
  capacidade,
  referencia,
}: {
  custos: CustoVisivel[]
  receitas: ReceitaVisivel[]
  impostoBps: number
  capacidade: number | null
  /** Ticket médio real do último evento apurado. null na primeira simulação. */
  referencia: { centavos: number; eventoNome: string } | null
}) {
  const linhasDeCusto = useMemo<LinhaDeCusto[]>(
    () =>
      custos.map((custo) => ({
        tipoValor: custo.tipoValor,
        valorOrcadoCentavos: custo.valorOrcadoCentavos,
        percentualBps: custo.percentualBps,
        valorRealizadoCentavos: custo.valorRealizadoCentavos,
      })),
    [custos],
  )

  const custoFixoCentavos = useMemo(() => custoFixo(linhasDeCusto, 'orcado'), [linhasDeCusto])
  const percentuaisBps = useMemo(() => somaDosPercentuais(linhasDeCusto), [linhasDeCusto])

  /** Receitas previstas que NÃO são bilheteria: abatem o custo fixo. */
  const outrasReceitasPrevistas = useMemo(
    () =>
      receitas
        .filter((receita) => !receita.ehBilheteria)
        .reduce((soma, receita) => soma + receita.valorPrevistoCentavos, 0),
    [receitas],
  )
  const bilheteriaPrevista = useMemo(
    () =>
      receitas
        .filter((receita) => receita.ehBilheteria)
        .reduce((soma, receita) => soma + receita.valorPrevistoCentavos, 0),
    [receitas],
  )

  /**
   * Palpite inicial do ticket: o do último evento apurado. Sem referência, cai
   * na bilheteria prevista dividida pela capacidade — que é o que o orçamento
   * do próprio evento já assume, mesmo sem dizer.
   */
  const ticketInicial: Centavos =
    referencia?.centavos ??
    (capacidade && capacidade > 0 && bilheteriaPrevista > 0
      ? Math.round(bilheteriaPrevista / capacidade)
      : 5000)

  const [ticketTexto, setTicketTexto] = useState(() => textoDeCentavos(ticketInicial))
  const [contarOutras, setContarOutras] = useState(false)

  const ticketMedioCentavos = centavosDeTexto(ticketTexto) ?? 0
  const outrasReceitasCentavos = contarOutras ? outrasReceitasPrevistas : 0

  const resultado = useMemo(
    () =>
      calcularPontoDeEquilibrio({
        ticketMedioCentavos,
        outrasReceitasCentavos,
        custoFixoCentavos,
        impostoBps,
        percentuaisVariaveisBps: percentuaisBps,
      }),
    [ticketMedioCentavos, outrasReceitasCentavos, custoFixoCentavos, impostoBps, percentuaisBps],
  )

  // Quantos pagantes a bilheteria ESPERADA do orçamento representa.
  const pagantesEsperados =
    ticketMedioCentavos > 0 && bilheteriaPrevista > 0
      ? Math.round(bilheteriaPrevista / ticketMedioCentavos)
      : null
  const folga =
    resultado.viavel && pagantesEsperados !== null
      ? pagantesEsperados - resultado.pagantesNecessarios
      : null

  const escala = Math.max(
    capacidade ?? 0,
    resultado.viavel ? resultado.pagantesNecessarios : 0,
    pagantesEsperados ?? 0,
    1,
  )
  const acimaDaCapacidade =
    resultado.viavel && capacidade !== null && resultado.pagantesNecessarios > capacidade
  const outrasSemImposto = subtrair(outrasReceitasPrevistas, aplicarBps(outrasReceitasPrevistas, impostoBps))

  return (
    <div className="mt-5 grid items-start gap-6 lg:grid-cols-[minmax(0,25rem)_1fr]">
      <section className="solido flex flex-col rounded-[var(--raio-grande)]">
        <header className="px-5.5 pb-2 pt-5">
          <h3 className="text-lg font-semibold text-tinta-forte">Simulação</h3>
          <p className="mt-0.5 text-xs text-tinta3">Mexa nos números e o equilíbrio muda na hora.</p>
        </header>

        <div className="flex flex-col gap-4 px-5.5 pb-5 pt-3">
          <Campo
            rotulo="Ticket médio"
            ajuda={
              referencia ? (
                <>
                  Ticket de {referencia.eventoNome}.{' '}
                  <button
                    type="button"
                    onClick={() => setTicketTexto(textoDeCentavos(referencia.centavos))}
                    className="font-semibold text-acento hover:underline"
                  >
                    Usar este de novo
                  </button>
                </>
              ) : (
                'Quanto cada pagante deixa na bilheteria.'
              )
            }
          >
            {(props) => (
              <EntradaValor
                {...props}
                prefixo="R$"
                value={ticketTexto}
                onChange={(evento) => setTicketTexto(evento.target.value)}
                onFocus={(evento) => evento.currentTarget.select()}
              />
            )}
          </Campo>

          <label className="flex items-center justify-between gap-4 rounded-[var(--raio-medio)] border border-linha px-4 py-3.5">
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-tinta-forte">Contar outras receitas</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-tinta3">
                <Valor centavos={outrasReceitasPrevistas} /> lançados em bar, camarote, patrocínio e
                mesas
              </span>
            </span>
            <Interruptor ligado={contarOutras} aoMudar={setContarOutras} rotulo="Contar outras receitas" />
          </label>
        </div>

        <dl className="border-t border-linha">
          <LinhaDeApoio rotulo="Custos previstos">
            <Valor centavos={custoFixoCentavos} className="font-semibold text-tinta-forte" />
          </LinhaDeApoio>
          <LinhaDeApoio rotulo="Imposto">
            <span className="num font-semibold text-tinta-forte">
              {formatarPercentual(impostoBps, impostoBps % 100 === 0 ? 0 : 1)}
            </span>
          </LinhaDeApoio>
          <LinhaDeApoio rotulo="Custos percentuais" apoio="taxas de canal e comissões">
            <span className="num font-semibold text-tinta-forte">
              {formatarPercentual(percentuaisBps, percentuaisBps % 100 === 0 ? 0 : 1)}
            </span>
          </LinhaDeApoio>
        </dl>
      </section>

      <Vidro className="flex flex-col gap-5 px-7 py-6">
        <span className="rotulo">
          {contarOutras ? 'Pagantes para zerar' : 'Pagantes para zerar só com bilheteria'}
        </span>

        {resultado.viavel ? (
          <>
            <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
              <span
                className={cn(
                  'cifra text-4xl',
                  acimaDaCapacidade ? 'text-critico' : 'text-tinta-forte',
                )}
              >
                {resultado.pagantesNecessarios.toLocaleString('pt-BR')}
              </span>
              <span className="pb-2">
                <span className="block text-md font-semibold text-tinta-forte">
                  {resultado.pagantesNecessarios === 1 ? 'pagante' : 'pagantes'}
                </span>
                <span className="block text-xs text-tinta2">
                  {capacidade
                    ? `${Math.round((resultado.pagantesNecessarios / capacidade) * 100)}% da capacidade de ${capacidade.toLocaleString('pt-BR')}`
                    : 'sem capacidade cadastrada'}
                </span>
              </span>
            </div>

            <BarraDeEquilibrio
              necessarios={resultado.pagantesNecessarios}
              esperados={pagantesEsperados}
              capacidade={capacidade}
              escala={escala}
            />

            {pagantesEsperados !== null && folga !== null && folga < 0 ? (
              <FaixaDeAviso tom="atencao" icone={<IconeAlerta />}>
                A bilheteria prevista — {plural(pagantesEsperados, 'pagante', 'pagantes')} a{' '}
                {formatarBRL(ticketMedioCentavos)} — fica{' '}
                <span className="font-semibold text-atencao">
                  {plural(Math.abs(folga), 'pagante abaixo', 'pagantes abaixo')}
                </span>{' '}
                do equilíbrio.
              </FaixaDeAviso>
            ) : null}

            {!contarOutras && outrasReceitasPrevistas > 0 ? (
              <OutrasReceitas
                outrasSemImposto={outrasSemImposto}
                custoFixo={custoFixoCentavos}
              />
            ) : null}

            <dl className="grid gap-5 border-t border-white/[0.08] pt-5 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-white/[0.08]">
              <Metrica rotulo="Contribuição por pagante">
                <Valor centavos={resultado.contribuicaoPorPaganteCentavos} />
              </Metrica>
              <Metrica rotulo="Custos a cobrir">
                <Valor centavos={resultado.faltaCobrirCentavos} />
              </Metrica>
              <Metrica rotulo="Folga da bilheteria">
                {folga === null ? (
                  <span className="text-tinta3">—</span>
                ) : (
                  <span className={folga < 0 ? 'text-critico' : 'text-apurado'}>
                    {folga < 0 ? '−' : '+'}
                    {plural(Math.abs(folga), 'pagante', 'pagantes')}
                  </span>
                )}
              </Metrica>
            </dl>

            <p className="num flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[var(--raio)] border border-white/[0.08] bg-black/20 px-4 py-3 text-xs text-tinta2">
              <span className="rotulo">Como calculamos</span>
              <span>
                {formatarValor(resultado.faltaCobrirCentavos)} ÷ ({formatarValor(ticketMedioCentavos)} ×
                (1 − {formatarPercentual(impostoBps, 0)} − {formatarPercentual(percentuaisBps, 0)})) ={' '}
                {resultado.contribuicaoPorPaganteCentavos > 0
                  ? (resultado.faltaCobrirCentavos / resultado.contribuicaoPorPaganteCentavos)
                      .toFixed(1)
                      .replace('.', ',')
                  : '—'}{' '}
                →{' '}
                <span className="font-semibold text-tinta-forte">
                  {plural(resultado.pagantesNecessarios, 'pagante', 'pagantes')}
                </span>
              </span>
            </p>
          </>
        ) : (
          <div className="flex flex-col gap-2 py-4">
            <p className="text-lg font-semibold text-critico">Não há ponto de equilíbrio</p>
            <p className="max-w-lg text-sm leading-relaxed text-tinta2">{resultado.motivo}</p>
            {resultado.contribuicaoPorPaganteCentavos <= 0 && ticketMedioCentavos > 0 ? (
              <p className="text-xs text-tinta3">
                Imposto ({formatarPercentual(impostoBps)}) mais custos percentuais (
                {formatarPercentual(percentuaisBps)}) consomem{' '}
                {formatarPercentual(impostoBps + percentuaisBps)} de cada ingresso.
              </p>
            ) : null}
          </div>
        )}
      </Vidro>
    </div>
  )
}

/**
 * A régua de lotação: violeta até o equilíbrio (o que ainda precisa
 * acontecer), marca lima na bilheteria prevista, escala até a capacidade.
 */
function BarraDeEquilibrio({
  necessarios,
  esperados,
  capacidade,
  escala,
}: {
  necessarios: number
  esperados: number | null
  capacidade: number | null
  escala: number
}) {
  const pos = (valor: number) => `${Math.min(100, (valor / escala) * 100)}%`
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative h-5">
        <span
          className="num absolute -translate-x-1/2 whitespace-nowrap text-2xs font-semibold text-violeta"
          style={{ left: pos(necessarios) }}
        >
          equilíbrio · {necessarios.toLocaleString('pt-BR')}
        </span>
      </div>
      <div className="trilho relative h-6 rounded-full">
        <span
          className="preenchimento-violeta absolute inset-y-0 left-0 rounded-full"
          style={{ width: pos(necessarios) }}
        />
        <span
          aria-hidden
          className="absolute inset-y-[-3px] w-[3px] -translate-x-1/2 rounded-full bg-tinta-forte"
          style={{ left: pos(necessarios) }}
        />
        {esperados !== null ? (
          <span
            aria-hidden
            className="absolute inset-y-[-3px] w-[3px] -translate-x-1/2 rounded-full bg-acento"
            style={{ left: pos(esperados) }}
          />
        ) : null}
      </div>
      <div className="relative h-5">
        {esperados !== null ? (
          <span
            className="num absolute -translate-x-1/2 whitespace-nowrap text-2xs font-semibold text-acento"
            style={{ left: pos(esperados) }}
          >
            bilheteria prevista · {esperados.toLocaleString('pt-BR')}
          </span>
        ) : null}
      </div>
      <div className="num flex justify-between text-2xs text-tinta3">
        <span>0</span>
        <span>{Math.round(escala / 2).toLocaleString('pt-BR')}</span>
        <span>
          {escala.toLocaleString('pt-BR')} {capacidade && escala === capacidade ? 'lugares' : 'pagantes'}
        </span>
      </div>
    </div>
  )
}

function OutrasReceitas({
  outrasSemImposto,
  custoFixo,
}: {
  outrasSemImposto: number
  custoFixo: number
}) {
  const pagaSozinha = outrasSemImposto >= custoFixo
  return (
    <FaixaDeAviso tom="acento" icone={<IconeConfere />}>
      Contando as outras receitas (
      <span className="font-semibold text-acento">{formatarBRL(outrasSemImposto)}</span> já sem
      imposto),{' '}
      {pagaSozinha
        ? 'a festa se paga antes do primeiro ingresso vendido.'
        : `faltariam ${formatarBRL(custoFixo - outrasSemImposto)} para a bilheteria cobrir. Ligue o interruptor para ver quantos pagantes.`}
    </FaixaDeAviso>
  )
}

function LinhaDeApoio({
  rotulo,
  apoio,
  children,
}: {
  rotulo: string
  apoio?: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-linha-sutil px-5.5 py-3.5 last:border-0">
      <dt>
        <span className="block text-sm text-tinta2">{rotulo}</span>
        {apoio ? <span className="block text-2xs text-tinta3">{apoio}</span> : null}
      </dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

function Metrica({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:px-5 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-xs text-tinta2">{rotulo}</dt>
      <dd className="cifra text-xl text-tinta-forte">{children}</dd>
    </div>
  )
}
