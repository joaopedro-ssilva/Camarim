/**
 * Camarim — componente de logo (React / Next.js)
 * Sem dependências. Vetores idênticos aos SVGs da pasta /svg.
 *
 * Exemplos:
 *   <CamarimLogo />                                   // assinatura horizontal, fundo escuro
 *   <CamarimLogo fundo="claro" height={28} />         // para header claro
 *   <CamarimLogo variant="simbolo" cor="mono" />      // herda a cor do texto (currentColor)
 *   <CamarimLogo variant="icone" height={40} />       // ícone do app (quadrado arredondado)
 */
import * as React from "react";

export const CAMARIM_CORES = {
  luz: "#CBF24A",
  coxia: "#111310",
  papel: "#F2F0E9",
  ensaio: "#E4E1D9",
} as const;

const LOGOTIPO = "M147.5 0Q163.26 0 175.5 8.48V0H197.5V100H175.5V91.52Q163.26 100 147.5 100Q126.79 100 112.14 85.36Q97.5 70.71 97.5 50Q97.5 29.29 112.14 14.64Q126.79 0 147.5 0ZM433.5 0Q449.26 0 461.5 8.48V0H483.5V100H461.5V91.52Q449.26 100 433.5 100Q412.79 100 398.14 85.36Q383.5 70.71 383.5 50Q383.5 29.29 398.14 14.64Q412.79 0 433.5 0ZM608 100V0H630V5.35Q639.39 0 651 0Q668.81 0 681.41 12.59Q682.23 13.42 683 14.27Q683.77 13.42 684.59 12.59Q697.19 0 715 0Q732.81 0 745.41 12.59Q758 25.19 758 43V100H736V43Q736 34.3 729.85 28.15Q723.7 22 715 22Q706.3 22 700.15 28.15Q694 34.3 694 43V100H672V43Q672 34.3 665.85 28.15Q659.7 22 651 22Q642.3 22 636.15 28.15Q630 34.3 630 43V100ZM217.5 100V0H239.5V5.35Q248.89 0 260.5 0Q278.31 0 290.91 12.59Q291.73 13.42 292.5 14.27Q293.27 13.42 294.09 12.59Q306.69 0 324.5 0Q342.31 0 354.91 12.59Q367.5 25.19 367.5 43V100H345.5V43Q345.5 34.3 339.35 28.15Q333.2 22 324.5 22Q315.8 22 309.65 28.15Q303.5 34.3 303.5 43V100H281.5V43Q281.5 34.3 275.35 28.15Q269.2 22 260.5 22Q251.8 22 245.65 28.15Q239.5 34.3 239.5 43V100ZM68 28.55Q59.48 21.4 48.37 22.05Q37.26 22.69 29.63 30.78Q21.99 38.88 21.99 50Q21.99 61.12 29.63 69.22Q37.26 77.31 48.37 77.95Q59.48 78.6 68 71.45L82.14 88.29Q66.93 101.07 47.09 99.92Q27.26 98.76 13.63 84.31Q-0.01 69.87 -0.01 50Q-0.01 30.13 13.63 15.69Q27.26 1.24 47.09 0.08Q66.93 -1.07 82.14 11.71ZM503.5 100V0H525.5V5.35Q534.89 0 546.5 0L552.5 0V22L546.5 22Q537.8 22 531.65 28.15Q525.5 34.3 525.5 43V100ZM147.5 22Q135.9 22 127.7 30.2Q119.5 38.4 119.5 50Q119.5 61.6 127.7 69.8Q135.9 78 147.5 78Q159.1 78 167.3 69.8Q175.5 61.6 175.5 50Q175.5 38.4 167.3 30.2Q159.1 22 147.5 22ZM433.5 22Q421.9 22 413.7 30.2Q405.5 38.4 405.5 50Q405.5 61.6 413.7 69.8Q421.9 78 433.5 78Q445.1 78 453.3 69.8Q461.48 61.61 461.5 50.04V49.96Q461.48 38.39 453.3 30.2Q445.1 22 433.5 22ZM566 100V0H588V100Z";
const PINGO_I = "M566 -14V-31Q566 -31.54 566.05 -32.08Q566.11 -32.62 566.21 -33.15Q566.32 -33.68 566.47 -34.19Q566.63 -34.71 566.84 -35.21Q567.04 -35.71 567.3 -36.19Q567.55 -36.66 567.85 -37.11Q568.15 -37.56 568.5 -37.98Q568.84 -38.4 569.22 -38.78Q569.6 -39.16 570.02 -39.5Q570.44 -39.85 570.89 -40.15Q571.34 -40.45 571.81 -40.7Q572.29 -40.96 572.79 -41.16Q573.29 -41.37 573.81 -41.53Q574.32 -41.68 574.85 -41.79Q575.38 -41.89 575.92 -41.95Q576.46 -42 577 -42Q577.54 -42 578.08 -41.95Q578.62 -41.89 579.15 -41.79Q579.68 -41.68 580.19 -41.53Q580.71 -41.37 581.21 -41.16Q581.71 -40.96 582.19 -40.7Q582.66 -40.45 583.11 -40.15Q583.56 -39.85 583.98 -39.5Q584.4 -39.16 584.78 -38.78Q585.16 -38.4 585.5 -37.98Q585.85 -37.56 586.15 -37.11Q586.45 -36.66 586.7 -36.19Q586.96 -35.71 587.16 -35.21Q587.37 -34.71 587.53 -34.19Q587.68 -33.68 587.79 -33.15Q587.89 -32.62 587.95 -32.08Q588 -31.54 588 -31V-14Z";
const PORTA = "M0.00 70.00L0.00 26.00A26.000 26.000 0 0 1 34.00 1.26L34.00 70.00Z M38.00 2.94A26.000 26.000 0 0 1 52.00 26.00L52.00 70.00L42.00 70.00Z"; // 52 x 70
const PORTA_PEQUENA = "M0.00 70.00L0.00 26.00A26.000 26.000 0 0 1 32.00 0.70L32.00 70.00Z M39.00 3.48A26.000 26.000 0 0 1 52.00 26.00L52.00 70.00L44.00 70.00Z"; // use abaixo de 32px

type Variant = "horizontal" | "vertical" | "logotipo" | "simbolo" | "icone";

export interface CamarimLogoProps extends Omit<React.SVGProps<SVGSVGElement>, "height"> {
  variant?: Variant;
  /** "auto" usa as cores da marca; "mono" usa currentColor em tudo. */
  cor?: "auto" | "mono";
  /** Fundo onde o logo vai ficar (define as cores no modo "auto"). */
  fundo?: "escuro" | "claro";
  /** Altura em px (a largura é proporcional). */
  height?: number;
  title?: string;
}

const VIEWBOX: Record<Variant, [number, number, number, number]> = {
  horizontal: [-150, -42, 908, 142],
  vertical: [0, -406, 758, 506],
  logotipo: [0, -42, 758, 142],
  simbolo: [0, 0, 52, 70],
  icone: [0, 0, 100, 100],
};

export function CamarimLogo({
  variant = "horizontal",
  cor = "auto",
  fundo = "escuro",
  height = 32,
  title = "Camarim",
  ...rest
}: CamarimLogoProps) {
  const [x, y, w, h] = VIEWBOX[variant];
  const width = (height * w) / h;
  const mono = cor === "mono";
  const escuro = fundo === "escuro";

  // Cores por parte do logo
  const corPorta = mono ? "currentColor" : escuro ? CAMARIM_CORES.luz : CAMARIM_CORES.coxia;
  const corTexto = mono ? "currentColor" : escuro ? CAMARIM_CORES.papel : CAMARIM_CORES.coxia;
  const corPingo = corPorta;

  const porta = (s: number, tx: number, ty: number, d = PORTA) => (
    <path fill={corPorta} transform={`translate(${tx} ${ty}) scale(${s})`} d={d} />
  );

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`${x} ${y} ${w} ${h}`}
      width={width}
      height={height}
      role="img"
      aria-label={title}
      {...rest}
    >
      <title>{title}</title>
      {variant === "icone" && (
        <>
          <rect width="100" height="100" rx="22.5" fill={mono ? "currentColor" : CAMARIM_CORES.luz} />
          <path
            fill={mono ? "#fff" : CAMARIM_CORES.coxia}
            transform={height <= 32 ? "translate(21.92 12.2) scale(1.08)" : "translate(24 15)"}
            d={height <= 32 ? PORTA_PEQUENA : PORTA}
          />
        </>
      )}
      {variant === "simbolo" && <path fill={corPorta} d={height <= 32 ? PORTA_PEQUENA : PORTA} />}
      {variant === "horizontal" && porta(142 / 70, -150, -42)}
      {variant === "vertical" && porta(300 / 70, 379 - (52 * 300) / 70 / 2, -406)}
      {(variant === "horizontal" || variant === "vertical" || variant === "logotipo") && (
        <>
          <path fill={corTexto} d={LOGOTIPO} />
          <path fill={variant === "logotipo" ? corTexto : corPingo} d={PINGO_I} />
        </>
      )}
    </svg>
  );
}

export default CamarimLogo;
