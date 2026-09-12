'use client'

import { useMemo, useState } from 'react'
import { Painel, RotuloMetrica, Valor } from '@/components/ui/basicos'
import { Campo, EntradaValor } from '@/components/ui/campo'
import {
  centavosDeTexto,
  formatarPercentual,
  textoDeCentavos,
  type Centavos,
} from '@/lib/money'
import { cn } from '@/lib/ui'
import type { CustoVisivel } from '@/modules/custos/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import {
  calcularPontoDeEquilibrio,
  custoFixo,
  somaDosPercentuais,
  type LinhaDeCusto,
} from '@/modules/relatorios/domain/calculos'

/**
 * Simulador de ponto de equilíbrio (seções 7 e 8).
 *
 * "A tela é um simulador: ticket médio e outras receitas são campos ajustáveis,
 * e o resultado recalcula NO CLIENTE, sem ida ao servidor."
 *
 * Isso é possível porque `calcularPontoDeEquilibrio` é função pura, sem I/O, no
 * mesmo módulo de domínio que o servidor usa. Cada tecla digitada refaz a conta
 * inteira em memória — não há requisição, não há indicador de carregamento, não
 * há como divergir do número que o servidor calcularia.
 *
 * O custo fixo e os percentuais vêm das linhas VIVAS de custo: editar um cachê
 * na aba ao lado move o ponto de equilíbrio aqui, no mesmo quadro.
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

  const custoFixoCentavos = useMemo(
    () => custoFixo(linhasDeCusto, 'orcado'),
    [linhasDeCusto],
  )
  const percentuaisBps = useMemo(() => somaDosPercentuais(linhasDeCusto), [linhasDeCusto])

  /** Receitas previstas que NÃO são bilheteria: abatem o custo fixo. */
  const outrasReceitasPrevistas = useMemo(
    () =>
      receitas
        .filter((receita) => !receita.ehBilheteria)
        .reduce((soma, receita) => soma + receita.valorPrevistoCentavos, 0),
    [receitas],
  )

  /**
   * Palpite inicial do ticket: o do último evento apurado. Sem referência, cai
   * na bilheteria prevista dividida pela capacidade — que é o que o orçamento
   * do próprio evento já está assumindo, mesmo sem dizer.
   */
  const bilheteriaPrevista = useMemo(
    () =>
      receitas
        .filter((receita) => receita.ehBilheteria)
        .reduce((soma, receita) => soma + receita.valorPrevistoCentavos, 0),
    [receitas],
  )

  const ticketInicial: Centavos =
    referencia?.centavos ??
    (capacidade && capacidade > 0 && bilheteriaPrevista > 0
      ? Math.round(bilheteriaPrevista / capacidade)
      : 5000)

  const [ticketTexto, setTicketTexto] = useState(() => textoDeCentavos(ticketInicial))
  const [outrasTexto, setOutrasTexto] = useState(() => textoDeCentavos(outrasReceitasPrevistas))

  const ticketMedioCentavos = centavosDeTexto(ticketTexto) ?? 0
  const outrasReceitasCentavos = centavosDeTexto(outrasTexto) ?? 0

  const resultado = useMemo(
    () =>
      calcularPontoDeEquilibrio({
        ticketMedioCentavos,
        outrasReceitasCentavos,
        custoFixoCentavos,
        impostoBps,
        percentuaisVariaveisBps: percentuaisBps,
      }),
    [
      ticketMedioCentavos,
      outrasReceitasCentavos,
      custoFixoCentavos,
      impostoBps,
      percentuaisBps,
    ],
  )

  const ocupacaoNecessaria =
    resultado.viavel && capacidade && capacidade > 0
      ? Math.round((resultado.pagantesNecessarios / capacidade) * 10_000)
      : null

  const acimaDaCapacidade =
    resultado.viavel && capacidade !== null && resultado.pagantesNecessarios > capacidade

  return (
    <div className="grid gap-5 py-5 lg:grid-cols-[22rem_1fr]">
      <Painel titulo="Simulação">
        <div className="flex flex-col gap-3 p-3">
          <Campo
            rotulo="Ticket médio"
            ajuda={
              referencia
                ? `${formatarValorCurto(referencia.centavos)} em ${referencia.eventoNome}`
                : 'Quanto cada pagante deixa na bilheteria'
            }
          >
            {(props) => (
              <EntradaValor
                {...props}
                value={ticketTexto}
                onChange={(evento) => setTicketTexto(evento.target.value)}
                onFocus={(evento) => evento.currentTarget.select()}
              />
            )}
          </Campo>

          <Campo
            rotulo="Outras receitas"
            ajuda="Bar, camarote, patrocínio — tudo que não é bilheteria"
          >
            {(props) => (
              <EntradaValor
                {...props}
                value={outrasTexto}
                onChange={(evento) => setOutrasTexto(evento.target.value)}
                onFocus={(evento) => evento.currentTarget.select()}
              />
            )}
          </Campo>

          {referencia ? (
            <button
              type="button"
              onClick={() => setTicketTexto(textoDeCentavos(referencia.centavos))}
              className="self-start text-xs text-acento underline-offset-2 hover:underline"
            >
              Usar o ticket do último evento
            </button>
          ) : null}
        </div>

        <dl className="divide-y divide-[var(--linha)] border-t border-linha">
          <LinhaDeApoio rotulo="Custo fixo orçado">
            <Valor centavos={custoFixoCentavos} />
          </LinhaDeApoio>
          <LinhaDeApoio rotulo="Imposto">
            <span className="num text-tinta2">{formatarPercentual(impostoBps)}</span>
          </LinhaDeApoio>
          <LinhaDeApoio rotulo="Custos percentuais">
            <span className="num text-tinta2">{formatarPercentual(percentuaisBps)}</span>
          </LinhaDeApoio>
        </dl>
      </Painel>

      <div className="flex flex-col gap-4">
        {resultado.viavel ? (
          <Painel>
            <div className="px-4 py-5">
              <RotuloMetrica>Pagantes necessários para zerar</RotuloMetrica>
              <p
                className={cn(
                  'num mt-1 text-4xl font-semibold tracking-tight',
                  acimaDaCapacidade ? 'valor-negativo' : 'text-tinta',
                )}
              >
                {resultado.pagantesNecessarios}
              </p>

              {ocupacaoNecessaria !== null ? (
                <p className="mt-1.5 text-sm text-tinta2">
                  <span className="num">{formatarPercentual(ocupacaoNecessaria, 0)}</span> da
                  capacidade de <span className="num">{capacidade}</span>
                  {acimaDaCapacidade ? (
                    <span className="ml-1.5 text-negativo">
                      — não cabe: o evento não fecha nem lotado
                    </span>
                  ) : null}
                </p>
              ) : null}

              {/* Barra de ocupação: só existe quando há capacidade cadastrada. */}
              {ocupacaoNecessaria !== null ? (
                <div className="mt-3 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-realce">
                  <div
                    className={cn('h-full', acimaDaCapacidade ? 'bg-negativo' : 'bg-acento')}
                    style={{ width: `${Math.min(ocupacaoNecessaria / 100, 100)}%` }}
                  />
                </div>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 gap-px border-t border-linha bg-linha">
              <Metrica rotulo="Contribuição por pagante">
                <Valor centavos={resultado.contribuicaoPorPaganteCentavos} />
              </Metrica>
              <Metrica rotulo="Falta cobrir">
                <Valor centavos={resultado.faltaCobrirCentavos} />
              </Metrica>
            </dl>
          </Painel>
        ) : (
          <Painel>
            <div className="px-4 py-6">
              <p className="text-sm font-medium text-negativo">Não há ponto de equilíbrio</p>
              <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-tinta2">
                {resultado.motivo}
              </p>
              {resultado.contribuicaoPorPaganteCentavos <= 0 &&
              ticketMedioCentavos > 0 ? (
                <p className="mt-3 text-xs text-tinta3">
                  Imposto ({formatarPercentual(impostoBps)}) mais custos percentuais (
                  {formatarPercentual(percentuaisBps)}) consomem{' '}
                  {formatarPercentual(impostoBps + percentuaisBps)} de cada ingresso.
                </p>
              ) : null}
            </div>
          </Painel>
        )}

        <p className="max-w-lg text-xs leading-relaxed text-tinta3">
          A conta usa o custo fixo <strong className="font-medium">orçado</strong> deste evento e
          os percentuais das linhas de custo variáveis. Editar um custo na aba ao lado muda este
          número na hora.
        </p>
      </div>
    </div>
  )
}

function LinhaDeApoio({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-3 py-1.5">
      <dt>
        <RotuloMetrica>{rotulo}</RotuloMetrica>
      </dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

function Metrica({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="bg-elevado px-4 py-2.5">
      <RotuloMetrica>{rotulo}</RotuloMetrica>
      <div className="mt-0.5 text-md">{children}</div>
    </div>
  )
}

/** 'R$ 58,00' sem depender do componente, para caber na linha de ajuda. */
function formatarValorCurto(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(centavos / 100)
}
