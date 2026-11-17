import { Barra, Valor, Vidro } from '@/components/ui/basicos'
import { IconeSetaCima } from '@/components/ui/icones'
import { formatarPercentual } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { APURADO, PREVISTO } from '@/modules/relatorios/domain/cenario'
import { GraficoDeMeses, type MesNoGrafico } from './grafico-de-meses'

/**
 * A abertura da tela: o card-herói de vidro com o resultado do mês, o confronto
 * orçado contra apurado e os doze meses.
 *
 * É o elemento-assinatura do produto. Todo evento é uma aposta feita antes das
 * portas abrirem e liquidada depois — a distância entre as duas barras é a
 * informação que sustenta a assinatura do cliente.
 *
 * Cores pela regra 2 do design: a barra e o número do orçado em violeta (ainda
 * vai acontecer), os do apurado em lima (já passou pelo caixa). O número herói
 * fica lima quando o mês já tem apuração, violeta quando ainda é só promessa.
 */
export function ResultadoDoMes({
  resultado,
  orcado,
  realizado,
  eventosApurados,
  totalDeEventos,
  variacaoBps,
  nomeDoMesAnterior,
  historico,
}: {
  /** O número que vale hoje: realizado onde houve apuração, orçado no resto. */
  resultado: number
  orcado: number
  realizado: number
  eventosApurados: number
  totalDeEventos: number
  /** Variação contra o mês anterior. null quando não há mês anterior com dado. */
  variacaoBps: number | null
  nomeDoMesAnterior: string
  /** Histórico para o gráfico. O mês corrente é o último da lista. */
  historico: MesNoGrafico[]
}) {
  const escala = Math.max(Math.abs(orcado), Math.abs(realizado), 1)

  return (
    <Vidro className="grid gap-8 px-6 py-6 sm:px-7.5 @4xl:grid-cols-2 @4xl:gap-13">
      <div className="flex min-w-0 flex-col gap-4.5">
        <span className="rotulo">Resultado do mês</span>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Valor
            centavos={resultado}
            lucro={eventosApurados > 0}
            previsto={eventosApurados === 0}
            className={cn(
              'cifra text-2xl sm:text-3xl',
              resultado === 0 && 'text-tinta-forte',
            )}
          />
          {variacaoBps !== null ? (
            <Variacao bps={variacaoBps} mesAnterior={nomeDoMesAnterior} />
          ) : (
            <span className="text-xs text-tinta3">sem base de comparação em {nomeDoMesAnterior}</span>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <LinhaDeConfronto
            rotulo={PREVISTO}
            valor={orcado}
            fracao={Math.abs(orcado) / escala}
            tom="violeta"
          />
          {eventosApurados > 0 ? (
            <LinhaDeConfronto
              rotulo={APURADO}
              valor={realizado}
              fracao={Math.abs(realizado) / escala}
              tom="lima"
            />
          ) : (
            <p className="text-xs text-tinta3">Nenhum evento apurado ainda neste mês</p>
          )}
        </div>

        <p className="text-xs text-tinta3">
          {totalDeEventos === 0
            ? 'Nenhum evento no mês'
            : `${plural(totalDeEventos, 'evento', 'eventos')} no mês · ${eventosApurados} com valores apurados`}
        </p>
      </div>

      <GraficoDeMeses meses={historico} />
    </Vidro>
  )
}

function LinhaDeConfronto({
  rotulo,
  valor,
  fracao,
  tom,
}: {
  rotulo: string
  valor: number
  fracao: number
  tom: 'violeta' | 'lima'
}) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="w-16 shrink-0 text-xs text-tinta3">{rotulo}</span>
      <Barra fracao={Math.max(fracao, 0.015)} tom={tom} className="flex-1" />
      <Valor
        centavos={valor}
        lucro={tom === 'lima'}
        previsto={tom === 'violeta'}
        className="w-28 shrink-0 text-right text-sm font-medium sm:w-32"
      />
    </div>
  )
}

/**
 * A variação contra o mês anterior. Variação não é cifra: é comparação, e por
 * isso usa o lima do acento na pílula (subiu) ou o rosa (caiu).
 */
function Variacao({ bps, mesAnterior }: { bps: number; mesAnterior: string }) {
  const subiu = bps >= 0
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]',
        subiu
          ? 'border-acento-borda bg-[rgba(188,242,63,0.14)] text-acento'
          : 'border-critico-borda bg-critico-suave text-critico',
      )}
    >
      <IconeSetaCima className={cn('size-3', !subiu && 'rotate-180')} />
      {formatarPercentual(Math.abs(bps), 0)} {subiu ? 'acima' : 'abaixo'} de {mesAnterior}
    </span>
  )
}
