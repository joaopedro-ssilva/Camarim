import { formatarValorCompacto } from '@/lib/money'
import { cn } from '@/lib/ui'

export interface BarraDoGrafico {
  /** Chave estável da barra. */
  id: string
  /** Texto sob a barra. Curto: o eixo é estreito por construção. */
  rotulo: string
  valor: number
  /** Ganha o acento. Use para "o item que a tela está falando sobre". */
  destaque?: boolean
  /** Texto do title nativo. Sem isso, cai no par rótulo + valor. */
  titulo?: string
}

/**
 * Barras de resultado, desenhadas com CSS.
 *
 * Sem biblioteca de gráfico: são retângulos e uma linha de base, e trazer
 * Recharts para isso custaria mais de cem quilobytes no cliente e obrigaria um
 * Server Component a virar Client Component pelo prazer de desenhar divs.
 *
 * **A linha de base fica no zero, não no rodapé.** Item com prejuízo desce. Um
 * gráfico que empurra o negativo para cima da base mente sobre o sinal — que é
 * justamente o que este produto não pode fazer.
 *
 * A escala é compartilhada entre positivo e negativo: a metade de cima recebe a
 * fração da altura correspondente ao maior ganho, e o resto fica para a maior
 * perda. Assim uma barra de -10 mil e outra de +10 mil têm o mesmo tamanho, e a
 * comparação visual continua valendo.
 *
 * Prejuízo é vermelho em qualquer posição: a regra de cor de dinheiro vale aqui
 * também. O acento marca só o destaque.
 */
export function GraficoDeBarras({
  barras,
  legenda,
  altura = 104,
  tom = 'neutro',
  className,
}: {
  barras: BarraDoGrafico[]
  /** Rótulo à esquerda da legenda. O pico entra sozinho à direita. */
  legenda: string
  /** Altura da área de plotagem, em pixels. */
  altura?: number
  /**
   * `neutro`: barras cinza e só o item em destaque no acento. Certo quando UM
   * item é o assunto — o mês corrente, no Início.
   *
   * `acento`: todas as barras no verde. Certo quando os itens são pares entre
   * si e o gráfico é a comparação em si, como no Comparativo, onde destacar um
   * evento seria arbitrário.
   *
   * Em ambos, prejuízo continua vermelho — e no tom `acento` ele salta MAIS,
   * porque verde contra vermelho separa melhor que cinza contra vermelho.
   */
  tom?: 'neutro' | 'acento'
  className?: string
}) {
  if (barras.length === 0) return null

  const maiorPositivo = Math.max(0, ...barras.map((barra) => barra.valor))
  const maiorNegativo = Math.min(0, ...barras.map((barra) => barra.valor))
  const amplitude = maiorPositivo - maiorNegativo || 1

  // Fração da altura ocupada pela metade positiva: é onde a linha de base cai.
  const fracaoPositiva = maiorPositivo / amplitude

  // Muitas barras finas precisam de menos vão entre elas para não sumirem.
  const vao = barras.length > 16 ? 'gap-px' : 'gap-1'

  /*
   * Teto de largura da barra, proporcional à altura da plotagem.
   *
   * Sem isso, quatro eventos numa tela larga viram quatro lajes de 350px: o
   * olho lê blocos, não barras, e a comparação de altura — que é a única coisa
   * que o gráfico faz — some. A coluna continua ocupando sua fatia da largura,
   * para o rótulo ficar alinhado; só o retângulo é que para de crescer.
   */
  const larguraMaxima = Math.round(altura * 0.6)

  /*
   * Teto de largura da figura inteira.
   *
   * Com poucas barras e uma tela larga, cada coluna herdava 400px e as barras
   * ficavam a meio metro umas das outras — comparar exige que estejam no mesmo
   * campo de visão. O teto encolhe a figura em vez de espalhá-la; com doze
   * barras ele passa da largura disponível e não tem efeito nenhum.
   */
  const larguraDaFigura = barras.length * Math.round(larguraMaxima * 1.75)

  return (
    <figure className={cn('min-w-0', className)}>
      <figcaption className="mb-3 flex items-baseline justify-between gap-2">
        <span className="text-xs text-tinta3">{legenda}</span>
        {maiorPositivo > 0 ? (
          <span className="num text-2xs text-tinta3">
            pico {formatarValorCompacto(maiorPositivo)}
          </span>
        ) : null}
      </figcaption>

      <div
        className={cn('flex items-stretch', vao)}
        style={{ height: `${altura}px`, maxWidth: `${larguraDaFigura}px` }}
      >
        {barras.map((barra) => (
          <Coluna
            key={barra.id}
            barra={barra}
            larguraMaxima={larguraMaxima}
            fracaoPositiva={fracaoPositiva}
            amplitude={amplitude}
            tom={tom}
          />
        ))}
      </div>

      <div className={cn('mt-2 flex', vao)} style={{ maxWidth: `${larguraDaFigura}px` }}>
        {barras.map((barra) => (
          <span
            key={`rotulo-${barra.id}`}
            className={cn(
              'num min-w-0 flex-1 truncate px-px text-center text-2xs',
              barra.destaque ? 'font-medium text-tinta2' : 'text-tinta3',
            )}
          >
            {barra.rotulo}
          </span>
        ))}
      </div>
    </figure>
  )
}

function Coluna({
  barra,
  larguraMaxima,
  fracaoPositiva,
  amplitude,
  tom,
}: {
  barra: BarraDoGrafico
  larguraMaxima: number
  fracaoPositiva: number
  amplitude: number
  tom: 'neutro' | 'acento'
}) {
  const negativo = barra.valor < 0
  const altura = Math.abs(barra.valor) / amplitude

  return (
    <div
      className="group relative flex min-w-0 flex-1 flex-col"
      title={barra.titulo ?? `${barra.rotulo}: ${formatarValorCompacto(barra.valor)}`}
    >
      {/* Metade de cima: da linha de base para o positivo. */}
      <div className="flex flex-col justify-end" style={{ height: `${fracaoPositiva * 100}%` }}>
        {!negativo ? (
          <span
            className={cn(
              'mx-auto w-full origin-bottom rounded-t-[3px]',
              'animate-[crescer_460ms_var(--ease-padrao)_both]',
              // No tom acento tudo é verde; o destaque então vira opacidade
              // cheia contra as demais levemente recuadas, em vez de outra cor.
              tom === 'acento'
                ? barra.destaque
                  ? 'bg-acento'
                  : 'bg-acento/70'
                : barra.destaque
                  ? 'bg-acento'
                  : 'bg-linha-forte',
            )}
            style={{ height: `${Math.max(altura * 100, 2)}%`, maxWidth: `${larguraMaxima}px` }}
          />
        ) : null}
      </div>

      {/* A linha de base é o zero. */}
      <span aria-hidden className="h-px w-full shrink-0 bg-linha" />

      {/* Metade de baixo: prejuízo. */}
      <div className="flex flex-1 flex-col justify-start">
        {negativo ? (
          <span
            className={cn(
              'mx-auto w-full origin-top rounded-b-[3px] bg-critico',
              'animate-[crescer_460ms_var(--ease-padrao)_both]',
            )}
            style={{ height: `${Math.max(altura * 100, 2)}%`, maxWidth: `${larguraMaxima}px` }}
          />
        ) : null}
      </div>
    </div>
  )
}
