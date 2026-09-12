import { Valor } from '@/components/ui/basicos'
import { formatarPercentual } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { ROTULO_CENARIO_RESULTADO } from '@/modules/relatorios/domain/calculos'
import { GraficoDeMeses, type MesNoGrafico } from './grafico-de-meses'

/**
 * A abertura da tela: o resultado do mês e o confronto entre o que foi
 * planejado e o que aconteceu.
 *
 * Este é o elemento-assinatura do produto. Todo evento é uma aposta feita antes
 * das portas abrirem e liquidada depois — e a distância entre as duas barras é
 * literalmente a informação que sustenta a assinatura do cliente. Um número
 * grande sozinho, sem base de comparação, não informa nada.
 *
 * O preenchimento das barras anima UMA vez, no carregamento. É o único momento
 * orquestrado da tela: em vez de cada bloco entrar deslizando (o tique clássico
 * de página gerada), só a informação central se apresenta. E anima `transform`,
 * não `width`, então não custa layout.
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
  const larguraOrcado = Math.abs(orcado) / escala
  const larguraRealizado = Math.abs(realizado) / escala

  return (
    <section className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0">
      <p className="text-xs text-tinta3">Resultado do mês</p>

      <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <Valor centavos={resultado} lucro className="cifra text-3xl" />
        {variacaoBps !== null ? (
          <Variacao bps={variacaoBps} mesAnterior={nomeDoMesAnterior} />
        ) : (
          <span className="text-xs text-tinta3">sem base de comparação em {nomeDoMesAnterior}</span>
        )}
      </div>

      <div className="mt-5 max-w-[34rem]">
        <Barra
          rotulo={ROTULO_CENARIO_RESULTADO.orcado}
          valor={orcado}
          largura={larguraOrcado}
          tom="orcado"
          atraso={0}
        />
        {eventosApurados > 0 ? (
          <Barra
            rotulo={ROTULO_CENARIO_RESULTADO.realizado}
            valor={realizado}
            largura={larguraRealizado}
            tom="realizado"
            atraso={90}
          />
        ) : (
          <p className="mt-2 text-xs text-tinta3">
            Nenhum evento apurado ainda neste mês
          </p>
        )}
      </div>

        <p className="mt-3 text-xs text-tinta3">
          {totalDeEventos === 0
            ? 'Nenhum evento no mês'
            : `${plural(totalDeEventos, 'evento', 'eventos')}, ${eventosApurados} com valores apurados`}
        </p>
      </div>

      <GraficoDeMeses meses={historico} />
    </section>
  )
}

function Barra({
  rotulo,
  valor,
  largura,
  tom,
  atraso,
}: {
  rotulo: string
  valor: number
  largura: number
  tom: 'orcado' | 'realizado'
  atraso: number
}) {
  const negativo = valor < 0

  return (
    <div className="flex items-center gap-3 py-1">
      <span className="w-[74px] shrink-0 text-xs text-tinta3">{rotulo}</span>
      <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-realce">
        <span
          className={cn(
            'absolute inset-y-0 left-0 w-full origin-left rounded-full',
            'animate-[preencher_520ms_var(--ease-padrao)_both]',
            negativo
              ? 'bg-critico'
              : tom === 'realizado'
                ? 'bg-serie-realizado'
                : 'bg-serie-orcado',
          )}
          style={{
            // A largura final vira escala: anima no compositor, sem relayout.
            //
            // O keyframe lê `--largura-final` e vence o transform inline
            // enquanto roda (animação está acima de inline na cascata). O
            // transform inline fica como rede: se a animação não rodar por
            // qualquer motivo, a barra ainda desenha a largura certa em vez de
            // aparecer cheia — que seria mentir sobre o número.
            ['--largura-final' as string]: String(Math.max(largura, 0.015)),
            transform: `scaleX(${Math.max(largura, 0.015)})`,
            animationDelay: `${atraso}ms`,
          }}
        />
      </span>
      <Valor centavos={valor} className="w-32 shrink-0 text-right text-sm sm:w-36" />
    </div>
  )
}

/**
 * A variação contra o mês anterior.
 *
 * O acento entra aqui, e só aqui, num número: a variação é uma COMPARAÇÃO, não
 * um valor monetário. A regra da seção 10 — positivo em neutro, nunca verde —
 * protege as cifras de R$ da tela, e todas elas seguem neutras. Colorir a
 * direção da variação é o que faz a leitura ser instantânea.
 */
function Variacao({ bps, mesAnterior }: { bps: number; mesAnterior: string }) {
  const subiu = bps >= 0
  return (
    <span className="flex items-baseline gap-1 text-sm">
      <span className={cn('font-medium', subiu ? 'text-acento' : 'valor-negativo')}>
        <span aria-hidden className="mr-0.5">
          {subiu ? '↑' : '↓'}
        </span>
        {formatarPercentual(Math.abs(bps), 0)}
      </span>
      <span className="text-tinta3">
        {subiu ? 'acima' : 'abaixo'} de {mesAnterior}
      </span>
    </span>
  )
}
