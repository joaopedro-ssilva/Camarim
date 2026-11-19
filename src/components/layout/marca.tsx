import { NOME_DO_PRODUTO } from '@/lib/marca'
import { cn } from '@/lib/ui'

/**
 * A marca do produto — "porta entreaberta" (kit em `docs/marca/kit`, v1).
 *
 * O nome NÃO é texto: o "camarim" foi desenhado letra por letra e vem como
 * vetor, igual aos SVGs do kit. Por isso esta é a única peça do sistema em que
 * `Camarim` não sai de `NOME_DO_PRODUTO` — trocar o nome do produto agora é
 * trocar `LOGOTIPO` e `PINGO_DO_I` aqui, com o vetor novo. O nome continua
 * vindo de lá no `aria-label`, que é o que o leitor de tela lê.
 *
 * As cores são da marca, não da escala do app (`--marca-*` em globals.css):
 * no escuro, porta e pingo do i em Luz e o nome em Papel; no claro, tudo em
 * Coxia — a regra do kit é "verde nunca sobre fundo claro". Quem decide é o
 * `data-tema` mais próximo, então a mesma peça serve a folha clara da landing.
 */

/** O "camarim" desenhado, em 758 × 100. */
const LOGOTIPO =
  'M147.5 0Q163.26 0 175.5 8.48V0H197.5V100H175.5V91.52Q163.26 100 147.5 100Q126.79 100 112.14 85.36Q97.5 70.71 97.5 50Q97.5 29.29 112.14 14.64Q126.79 0 147.5 0ZM433.5 0Q449.26 0 461.5 8.48V0H483.5V100H461.5V91.52Q449.26 100 433.5 100Q412.79 100 398.14 85.36Q383.5 70.71 383.5 50Q383.5 29.29 398.14 14.64Q412.79 0 433.5 0ZM608 100V0H630V5.35Q639.39 0 651 0Q668.81 0 681.41 12.59Q682.23 13.42 683 14.27Q683.77 13.42 684.59 12.59Q697.19 0 715 0Q732.81 0 745.41 12.59Q758 25.19 758 43V100H736V43Q736 34.3 729.85 28.15Q723.7 22 715 22Q706.3 22 700.15 28.15Q694 34.3 694 43V100H672V43Q672 34.3 665.85 28.15Q659.7 22 651 22Q642.3 22 636.15 28.15Q630 34.3 630 43V100ZM217.5 100V0H239.5V5.35Q248.89 0 260.5 0Q278.31 0 290.91 12.59Q291.73 13.42 292.5 14.27Q293.27 13.42 294.09 12.59Q306.69 0 324.5 0Q342.31 0 354.91 12.59Q367.5 25.19 367.5 43V100H345.5V43Q345.5 34.3 339.35 28.15Q333.2 22 324.5 22Q315.8 22 309.65 28.15Q303.5 34.3 303.5 43V100H281.5V43Q281.5 34.3 275.35 28.15Q269.2 22 260.5 22Q251.8 22 245.65 28.15Q239.5 34.3 239.5 43V100ZM68 28.55Q59.48 21.4 48.37 22.05Q37.26 22.69 29.63 30.78Q21.99 38.88 21.99 50Q21.99 61.12 29.63 69.22Q37.26 77.31 48.37 77.95Q59.48 78.6 68 71.45L82.14 88.29Q66.93 101.07 47.09 99.92Q27.26 98.76 13.63 84.31Q-0.01 69.87 -0.01 50Q-0.01 30.13 13.63 15.69Q27.26 1.24 47.09 0.08Q66.93 -1.07 82.14 11.71ZM503.5 100V0H525.5V5.35Q534.89 0 546.5 0L552.5 0V22L546.5 22Q537.8 22 531.65 28.15Q525.5 34.3 525.5 43V100ZM147.5 22Q135.9 22 127.7 30.2Q119.5 38.4 119.5 50Q119.5 61.6 127.7 69.8Q135.9 78 147.5 78Q159.1 78 167.3 69.8Q175.5 61.6 175.5 50Q175.5 38.4 167.3 30.2Q159.1 22 147.5 22ZM433.5 22Q421.9 22 413.7 30.2Q405.5 38.4 405.5 50Q405.5 61.6 413.7 69.8Q421.9 78 433.5 78Q445.1 78 453.3 69.8Q461.48 61.61 461.5 50.04V49.96Q461.48 38.39 453.3 30.2Q445.1 22 433.5 22ZM566 100V0H588V100Z'

/** O pingo do i, que na assinatura colorida acende junto com a porta. */
const PINGO_DO_I =
  'M566 -14V-31Q566 -31.54 566.05 -32.08Q566.11 -32.62 566.21 -33.15Q566.32 -33.68 566.47 -34.19Q566.63 -34.71 566.84 -35.21Q567.04 -35.71 567.3 -36.19Q567.55 -36.66 567.85 -37.11Q568.15 -37.56 568.5 -37.98Q568.84 -38.4 569.22 -38.78Q569.6 -39.16 570.02 -39.5Q570.44 -39.85 570.89 -40.15Q571.34 -40.45 571.81 -40.7Q572.29 -40.96 572.79 -41.16Q573.29 -41.37 573.81 -41.53Q574.32 -41.68 574.85 -41.79Q575.38 -41.89 575.92 -41.95Q576.46 -42 577 -42Q577.54 -42 578.08 -41.95Q578.62 -41.89 579.15 -41.79Q579.68 -41.68 580.19 -41.53Q580.71 -41.37 581.21 -41.16Q581.71 -40.96 582.19 -40.7Q582.66 -40.45 583.11 -40.15Q583.56 -39.85 583.98 -39.5Q584.4 -39.16 584.78 -38.78Q585.16 -38.4 585.5 -37.98Q585.85 -37.56 586.15 -37.11Q586.45 -36.66 586.7 -36.19Q586.96 -35.71 587.16 -35.21Q587.37 -34.71 587.53 -34.19Q587.68 -33.68 587.79 -33.15Q587.89 -32.62 587.95 -32.08Q588 -31.54 588 -31V-14Z'

/** A porta, em 52 × 70. */
const PORTA =
  'M0 70L0 26A26 26 0 0 1 34 1.26L34 70Z M38 2.94A26 26 0 0 1 52 26L52 70L42 70Z'

/** A porta com a fresta mais aberta, para abaixo de 32px — a normal vira um bloco só. */
const PORTA_PEQUENA =
  'M0 70L0 26A26 26 0 0 1 32 0.7L32 70Z M39 3.48A26 26 0 0 1 52 26L52 70L44 70Z'

/**
 * A assinatura horizontal: porta + nome. Mínimo do kit: 96px de largura — a
 * menor aqui (`normal`, 24px de altura) tem 153.
 */
export function Marca({
  className,
  tamanho = 'normal',
}: {
  className?: string
  tamanho?: 'normal' | 'grande'
}) {
  return (
    // O `className` de quem usa costuma trazer respiro (padding): fica no
    // invólucro, para não encolher o desenho dentro da caixa do SVG.
    <span className={cn('flex', className)}>
      <svg
        viewBox="-150 -42 908 142"
        role="img"
        aria-label={NOME_DO_PRODUTO}
        className={cn('w-auto shrink-0', tamanho === 'grande' ? 'h-8' : 'h-6')}
      >
        <path
          fill="var(--marca-porta)"
          transform={`translate(-150 -42) scale(${142 / 70})`}
          d={PORTA}
        />
        <path fill="var(--marca-texto)" d={LOGOTIPO} />
        <path fill="var(--marca-porta)" d={PINGO_DO_I} />
      </svg>
    </span>
  )
}

/**
 * O ícone: a porta num quadrado de cantos arredondados. Para onde o nome não
 * cabe — o cabeçalho do celular. No escuro é o quadrado Luz com a porta em
 * Coxia; no claro, o inverso (o kit tem as duas versões).
 *
 * `pequeno` troca para a porta de fresta aberta, que o kit manda usar abaixo de
 * 32px — com a normal, a fresta some e a porta vira um retângulo.
 */
export function SinalDaMarca({ className, pequeno = false }: { className?: string; pequeno?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={className}>
      <rect width="100" height="100" rx="22.5" fill="var(--marca-icone-fundo)" />
      <path
        fill="var(--marca-icone-porta)"
        transform={pequeno ? 'translate(21.92 12.2) scale(1.08)' : 'translate(24 15)'}
        d={pequeno ? PORTA_PEQUENA : PORTA}
      />
    </svg>
  )
}
