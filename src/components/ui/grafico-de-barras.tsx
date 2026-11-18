import { formatarValorCompacto } from '@/lib/money'
import { cn } from '@/lib/ui'

export interface BarraDoGrafico {
  /** Chave estável da barra. */
  id: string
  /** Texto sob a barra. Curto: o eixo é estreito por construção. */
  rotulo: string
  /**
   * Para pouco espaço (menos de 28rem de conteúdo): "J", "F", "M". Sem isto, no
   * celular os meses viravam "d…", "m…" — corte que não diz nada.
   */
  rotuloCurto?: string
  valor: number
  /** O item de que a tela fala (o mês corrente no Início). Ganha o gel lima. */
  destaque?: boolean
  /**
   * Só no tom `series`: o valor já foi apurado (lima) ou ainda é orçado
   * (violeta). É a regra 2 do design aplicada ao gráfico.
   */
  serie?: 'apurado' | 'orcado'
  /** Texto do title nativo. Sem isso, cai no par rótulo + valor. */
  titulo?: string
}

/**
 * Barras de resultado, desenhadas com CSS — a única figura de barras do
 * sistema (Início, Comparativo e Mensal são adaptadores finos sobre ela).
 *
 * Sem biblioteca de gráfico: são retângulos e uma linha de base, e trazer uma
 * custaria mais de cem quilobytes no cliente para desenhar divs.
 *
 * **A linha de base fica no zero.** Prejuízo desce, em rosa. A escala é
 * compartilhada entre positivo e negativo, então -10 mil e +10 mil têm o mesmo
 * tamanho e a comparação continua valendo.
 *
 * Dois tons, os dois do design system:
 *  - `neutro` (Início, Mensal): barras em vidro cinza, o PICO um degrau mais
 *    claro e só o item em destaque no gel lima. Um item é o assunto.
 *  - `series` (Comparativo): cada barra na cor da série — lima apurado,
 *    violeta orçado — com o valor escrito em cima. Os itens são pares.
 */
export function GraficoDeBarras({
  barras,
  legenda,
  altura = 110,
  tom = 'neutro',
  mostrarValores = false,
  semLegenda = false,
  className,
}: {
  barras: BarraDoGrafico[]
  /** Rótulo estrutural à esquerda da legenda. O pico entra sozinho à direita. */
  legenda: string
  /** Altura da área de plotagem, em pixels. */
  altura?: number
  tom?: 'neutro' | 'series'
  /** Escreve o valor compacto em cima de cada barra ("144,8 mil"). */
  mostrarValores?: boolean
  /** Quem desenha a própria legenda (o Comparativo tem a da série). */
  semLegenda?: boolean
  className?: string
}) {
  if (barras.length === 0) return null

  const maiorPositivo = Math.max(0, ...barras.map((barra) => barra.valor))
  const maiorNegativo = Math.min(0, ...barras.map((barra) => barra.valor))
  const amplitude = maiorPositivo - maiorNegativo || 1
  const fracaoPositiva = maiorPositivo / amplitude
  const idDoPico = barras.reduce((pico, barra) => (barra.valor > pico.valor ? barra : pico)).id

  // Espaço reservado em cima para o valor escrito, quando há.
  const reservaDoValor = mostrarValores ? 20 : 0

  return (
    <figure className={cn('min-w-0', className)}>
      {semLegenda ? null : (
        <figcaption className="mb-4 flex items-baseline justify-between gap-2">
          <span className="rotulo">{legenda}</span>
          {maiorPositivo > 0 ? (
            <span className="num text-2xs text-tinta3">
              pico {formatarValorCompacto(maiorPositivo)}
            </span>
          ) : null}
        </figcaption>
      )}

      <div
        className={cn('flex items-stretch', tom === 'neutro' ? 'gap-2' : 'gap-0')}
        style={{ height: `${altura + reservaDoValor}px` }}
        role="img"
        aria-label={legenda}
      >
        {barras.map((barra) => (
          <Coluna
            key={barra.id}
            barra={barra}
            fracaoPositiva={fracaoPositiva}
            amplitude={amplitude}
            tom={tom}
            ehPico={barra.id === idDoPico && barra.valor > 0}
            mostrarValor={mostrarValores}
            reservaDoValor={reservaDoValor}
          />
        ))}
      </div>

      <div className={cn('mt-2.5 flex', tom === 'neutro' ? 'gap-2' : 'gap-0')}>
        {barras.map((barra) => (
          <span
            key={`rotulo-${barra.id}`}
            className={cn(
              'num min-w-0 flex-1 truncate px-px text-center text-2xs',
              barra.destaque ? 'font-semibold text-tinta' : 'text-tinta3',
            )}
          >
            {barra.rotuloCurto ? (
              <>
                <span className="@md:hidden">{barra.rotuloCurto}</span>
                <span className="hidden @md:inline">{barra.rotulo}</span>
              </>
            ) : (
              barra.rotulo
            )}
          </span>
        ))}
      </div>
    </figure>
  )
}

function Coluna({
  barra,
  fracaoPositiva,
  amplitude,
  tom,
  ehPico,
  mostrarValor,
  reservaDoValor,
}: {
  barra: BarraDoGrafico
  fracaoPositiva: number
  amplitude: number
  tom: 'neutro' | 'series'
  ehPico: boolean
  mostrarValor: boolean
  reservaDoValor: number
}) {
  const negativo = barra.valor < 0
  const fracao = Math.max(Math.abs(barra.valor) / amplitude, 0.02)
  const valorCompacto = formatarValorCompacto(barra.valor).replace(/^R\$\s*/, '').replace(/^-/, '−')

  const estiloPositivo =
    tom === 'neutro'
      ? barra.destaque
        ? 'barra-gel-lima'
        : ehPico
          ? 'bg-white/[0.17]'
          : 'bg-white/[0.09]'
      : barra.serie === 'orcado'
        ? 'barra-serie-orcado'
        : 'barra-serie-apurado'

  return (
    <div
      className="relative flex min-w-0 flex-1 flex-col items-center"
      title={barra.titulo ?? `${barra.rotulo}: ${formatarValorCompacto(barra.valor)}`}
      style={{ paddingTop: `${reservaDoValor}px` }}
    >
      {/* Metade de cima: da linha de base para o positivo. */}
      <div
        className="flex w-full flex-col items-center justify-end gap-1.5"
        style={{ height: `${fracaoPositiva * 100}%` }}
      >
        {!negativo && mostrarValor ? <ValorDaBarra texto={valorCompacto} forte={ehPico} /> : null}
        {!negativo ? (
          <span
            className={cn(
              'block origin-bottom animate-[crescer_460ms_var(--ease-padrao)_both]',
              tom === 'neutro' ? 'w-full rounded-[5px_5px_3px_3px]' : 'w-[56%] rounded-[6px_6px_2px_2px]',
              estiloPositivo,
            )}
            style={{ height: `${fracao * 100}%`, minHeight: 4 }}
          />
        ) : null}
      </div>

      {/* A linha de base é o zero. */}
      {tom === 'series' ? (
        <span aria-hidden className="h-px w-full shrink-0 bg-white/[0.14]" />
      ) : null}

      {/* Metade de baixo: prejuízo. */}
      <div className="flex w-full flex-1 flex-col items-center justify-start gap-1">
        {negativo ? (
          <>
            <span
              className={cn(
                'block origin-top animate-[crescer_460ms_var(--ease-padrao)_both] bg-[#ff4d6d]',
                tom === 'neutro' ? 'w-full rounded-[3px_3px_5px_5px]' : 'w-[56%] rounded-[2px_2px_6px_6px]',
              )}
              style={{ height: `${fracao * 100}%`, minHeight: 4 }}
            />
            {mostrarValor ? <ValorDaBarra texto={valorCompacto} negativo /> : null}
          </>
        ) : null}
      </div>
    </div>
  )
}

function ValorDaBarra({
  texto,
  forte = false,
  negativo = false,
}: {
  texto: string
  forte?: boolean
  negativo?: boolean
}) {
  return (
    <span
      className={cn(
        'num whitespace-nowrap text-2xs font-medium leading-none',
        negativo ? 'text-critico' : forte ? 'text-tinta-forte' : 'text-tinta2',
      )}
    >
      {texto}
    </span>
  )
}
