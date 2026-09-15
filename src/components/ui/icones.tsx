import type { SVGProps } from 'react'

/**
 * Ícones do sistema, desenhados à mão.
 *
 * Não é biblioteca de ícones: são poucos símbolos, todos de traço 1.5 na grade de
 * 16, e uma dependência de milhares deles para usar uma dúzia seria peso morto no
 * bundle — a especificação pede exatamente essa checagem antes de instalar
 * qualquer coisa.
 *
 * Todos herdam `currentColor` e o tamanho vem do `className`, então um ícone
 * nunca carrega cor própria: quem decide é o contexto onde ele está.
 */
type PropsIcone = SVGProps<SVGSVGElement>

function Base({ children, ...resto }: PropsIcone) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...resto}
    >
      {children}
    </svg>
  )
}

export function IconeCasa(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M2.5 6.8 8 2.5l5.5 4.3V13a.5.5 0 0 1-.5.5H3a.5.5 0 0 1-.5-.5z" />
      <path d="M6.3 13.5v-4h3.4v4" />
    </Base>
  )
}

export function IconeCalendario(props: PropsIcone) {
  return (
    <Base {...props}>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
    </Base>
  )
}

export function IconePessoas(props: PropsIcone) {
  return (
    <Base {...props}>
      <circle cx="6.2" cy="6" r="2.3" />
      <path d="M2.2 13.3c0-2.2 1.8-3.6 4-3.6s4 1.4 4 3.6" />
      <path d="M11 4.1a2.3 2.3 0 0 1 0 4.3M11.8 13.3c0-1.5-.5-2.6-1.4-3.3" />
    </Base>
  )
}

export function IconeEtiqueta(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M8.3 2.5H13a.5.5 0 0 1 .5.5v4.7a1 1 0 0 1-.3.7l-5 5a1 1 0 0 1-1.4 0L2.6 9.2a1 1 0 0 1 0-1.4l5-5a1 1 0 0 1 .7-.3z" />
      <circle cx="10.6" cy="5.4" r="1" />
    </Base>
  )
}

export function IconeLocal(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M8 14s4.5-4.1 4.5-7.7a4.5 4.5 0 0 0-9 0C3.5 9.9 8 14 8 14z" />
      <circle cx="8" cy="6.3" r="1.6" />
    </Base>
  )
}

export function IconeMegafone(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M3 6.5v3a1 1 0 0 0 1 1h1.6L10 13.2V2.8L5.6 5.5H4a1 1 0 0 0-1 1z" />
      <path d="M12.4 5.8a3.2 3.2 0 0 1 0 4.4" />
    </Base>
  )
}

/**
 * Configuracao como controles deslizantes.
 *
 * A engrenagem classica precisa de dentes para ser lida como engrenagem, e em
 * 16px com traco de 1.5 os dentes viram um asterisco. Tres cursores sao
 * inequivocos nesse tamanho.
 */
export function IconeEngrenagem(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      <circle cx="6" cy="4.5" r="1.5" fill="var(--fundo-afundado)" />
      <circle cx="10.5" cy="8" r="1.5" fill="var(--fundo-afundado)" />
      <circle cx="5" cy="11.5" r="1.5" fill="var(--fundo-afundado)" />
    </Base>
  )
}

export function IconeMoeda(props: PropsIcone) {
  return (
    <Base {...props}>
      <ellipse cx="8" cy="4.4" rx="5" ry="2" />
      <path d="M3 4.4v7.2c0 1.1 2.2 2 5 2s5-.9 5-2V4.4" />
      <path d="M3 8c0 1.1 2.2 2 5 2s5-.9 5-2" />
    </Base>
  )
}

export function IconePublico(props: PropsIcone) {
  return (
    <Base {...props}>
      <circle cx="8" cy="4.6" r="2" />
      <path d="M4.4 13.4c0-2 1.6-3.3 3.6-3.3s3.6 1.3 3.6 3.3" />
      <path d="M2 12.4c0-1.3.6-2.2 1.6-2.7M14 12.4c0-1.3-.6-2.2-1.6-2.7" />
    </Base>
  )
}

export function IconeAlerta(props: PropsIcone) {
  return (
    <Base {...props}>
      <circle cx="8" cy="8" r="5.6" />
      <path d="M8 5.2v3.4" />
      <circle cx="8" cy="10.8" r=".55" fill="currentColor" stroke="none" />
    </Base>
  )
}

export function IconeMais(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M8 3.4v9.2M3.4 8h9.2" />
    </Base>
  )
}

export function IconeChevron(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M6.2 3.8 10.4 8l-4.2 4.2" />
    </Base>
  )
}

/**
 * Ponto de estado. Fica ao lado do rótulo numa etiqueta e é o que permite
 * escanear uma coluna de status sem ler palavra por palavra.
 */
export function Ponto({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={className}
      style={{
        display: 'inline-block',
        width: 5,
        height: 5,
        borderRadius: 999,
        background: 'currentColor',
      }}
    />
  )
}

/**
 * Comparativo: três barras de alturas diferentes sobre uma linha de base.
 *
 * A linha de base é o que distingue este ícone de "três traços": sem ela, no
 * tamanho de 16px, o desenho lê como lista. Barras desiguais, porque um gráfico
 * de barras iguais não compara nada.
 */
export function IconeComparativo(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M2.5 13.5h11" />
      <path d="M4.8 13.5V9M8 13.5V4.5M11.2 13.5V7" />
    </Base>
  )
}

/**
 * Mensal: folha de calendário com uma linha de valor dentro.
 *
 * Distingue-se do ícone de evento (calendário vazio) porque este não é sobre
 * datas — é sobre o que sobrou no fim do mês.
 */
export function IconeMensal(props: PropsIcone) {
  return (
    <Base {...props}>
      <rect x="2.5" y="3.5" width="11" height="10" rx="1.5" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" />
      <path d="M5.5 10.2h5" />
    </Base>
  )
}
