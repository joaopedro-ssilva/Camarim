import type { SVGProps } from 'react'

/**
 * Ícones do sistema — os do design system (Fundamentos, seção 05): traço 1,6
 * na grade de 24, pontas arredondadas.
 *
 * Não é biblioteca de ícones: são poucos símbolos, e uma dependência de
 * milhares para usar três dúzias seria peso morto no bundle.
 *
 * Todos herdam `currentColor` e o tamanho vem do `className`, então um ícone
 * nunca carrega cor própria: quem decide é o contexto onde ele está.
 */
type PropsIcone = SVGProps<SVGSVGElement>

function Base({ children, strokeWidth = 1.6, ...resto }: PropsIcone) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...resto}
    >
      {children}
    </svg>
  )
}

// --- navegação ------------------------------------------------------------

export function IconeCasa(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M3.5 10.6 12 3.8l8.5 6.8V20a1.2 1.2 0 0 1-1.2 1.2h-4.1v-6.1H8.8v6.1H4.7A1.2 1.2 0 0 1 3.5 20z" />
    </Base>
  )
}

export function IconeCalendario(props: PropsIcone) {
  return (
    <Base {...props}>
      <rect x="3.2" y="5" width="17.6" height="16" rx="3.2" />
      <path d="M8 2.8v4M16 2.8v4M3.2 10.2h17.6" />
    </Base>
  )
}

export function IconeComparativo(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M5 20.4V12.6M12 20.4V4.6M19 20.4V9.2" />
    </Base>
  )
}

/** Mensal: carteira — o que sobrou no fim do mês. */
export function IconeMensal(props: PropsIcone) {
  return (
    <Base {...props}>
      <rect x="3" y="5.6" width="18" height="13.6" rx="3.2" />
      <path d="M3 10.4h18" />
      <circle cx="16.6" cy="14.8" r="1.2" />
    </Base>
  )
}

export function IconePessoas(props: PropsIcone) {
  return (
    <Base {...props}>
      <circle cx="9.4" cy="8.4" r="3.4" />
      <path d="M3 20.6c0-3.5 2.9-5.4 6.4-5.4s6.4 1.9 6.4 5.4" />
      <path d="M16.6 5.6a3.2 3.2 0 0 1 0 6" />
      <path d="M18 14.2c2.3.7 3 2.4 3 4.2" />
    </Base>
  )
}

export function IconeEtiqueta(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M12.6 3.2h6.6a1.6 1.6 0 0 1 1.6 1.6v6.6L11 20.9 3.1 13z" />
      <circle cx="16.6" cy="7.4" r="1.3" />
    </Base>
  )
}

export function IconeLocal(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M12 21.2s7.2-5.8 7.2-11.2a7.2 7.2 0 1 0-14.4 0c0 5.4 7.2 11.2 7.2 11.2z" />
      <circle cx="12" cy="9.8" r="2.6" />
    </Base>
  )
}

export function IconeMegafone(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M4 9.2h4.2L14 5v14l-5.8-4.2H4z" />
      <path d="M17.6 9.4a4 4 0 0 1 0 5.2" />
    </Base>
  )
}

/** Configurações: três cursores. Engrenagem vira asterisco em tamanho pequeno. */
export function IconeEngrenagem(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M3.2 7.4h9.4M17.4 7.4h3.4M3.2 12h3.4M11.2 12h9.6M3.2 16.6h11M19.6 16.6h1.2" />
      <circle cx="15" cy="7.4" r="2.2" />
      <circle cx="8.8" cy="12" r="2.2" />
      <circle cx="16.8" cy="16.6" r="2.2" />
    </Base>
  )
}

// --- ações ----------------------------------------------------------------

export function IconeMais(props: PropsIcone) {
  return (
    <Base strokeWidth={2.1} {...props}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  )
}

/** Chevron para a direita (navegação, expandir). Gire com `rotate-*`. */
export function IconeChevron(props: PropsIcone) {
  return (
    <Base strokeWidth={1.9} {...props}>
      <path d="m9.5 6 6 6-6 6" />
    </Base>
  )
}

export function IconeChevronBaixo(props: PropsIcone) {
  return (
    <Base strokeWidth={1.9} {...props}>
      <path d="m6 9.5 6 6 6-6" />
    </Base>
  )
}

/** Seletor de organização: duas setas, para cima e para baixo. */
export function IconeTrocar(props: PropsIcone) {
  return (
    <Base strokeWidth={2} {...props}>
      <path d="m8 10 4-4 4 4M8 14l4 4 4-4" />
    </Base>
  )
}

export function IconeVoltar(props: PropsIcone) {
  return (
    <Base strokeWidth={1.9} {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </Base>
  )
}

export function IconeSetaExterna(props: PropsIcone) {
  return (
    <Base strokeWidth={2} {...props}>
      <path d="M7 17 17 7M9 7h8v8" />
    </Base>
  )
}

export function IconeSetaCima(props: PropsIcone) {
  return (
    <Base strokeWidth={2.6} {...props}>
      <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
    </Base>
  )
}

export function IconeBusca(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <circle cx="10.8" cy="10.8" r="6.6" />
      <path d="M15.6 15.6 20.5 20.5" />
    </Base>
  )
}

export function IconeOrdenar(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M7 4.5v15M7 19.5 3.6 16M17 19.5v-15M17 4.5 20.4 8" />
    </Base>
  )
}

export function IconeLapis(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M4 20h4L19.2 8.8a2.8 2.8 0 0 0-4-4L4 16z" />
      <path d="m13.6 6.4 4 4" />
    </Base>
  )
}

export function IconeDuplicar(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <rect x="8" y="8" width="12.4" height="12.4" rx="2.6" />
      <path d="M15.8 8V5.6A2 2 0 0 0 13.8 3.6H5.6a2 2 0 0 0-2 2v8.2a2 2 0 0 0 2 2H8" />
    </Base>
  )
}

export function IconeBaixar(props: PropsIcone) {
  return (
    <Base strokeWidth={1.9} {...props}>
      <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14" />
    </Base>
  )
}

export function IconeLixeira(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M4 6.8h16M9.6 6.8V4.8a1.2 1.2 0 0 1 1.2-1.2h2.4a1.2 1.2 0 0 1 1.2 1.2v2M6.4 6.8l.9 12.2a1.6 1.6 0 0 0 1.6 1.4h6.2a1.6 1.6 0 0 0 1.6-1.4l.9-12.2" />
    </Base>
  )
}

export function IconeFechar(props: PropsIcone) {
  return (
    <Base strokeWidth={2.1} {...props}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  )
}

export function IconeConfere(props: PropsIcone) {
  return (
    <Base strokeWidth={2.2} {...props}>
      <path d="m5 12.5 4.2 4.2L19 7" />
    </Base>
  )
}

export function IconeClipe(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="m20 11.5-8.2 8.2a5 5 0 0 1-7-7l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6" />
    </Base>
  )
}

export function IconeCamera(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <rect x="3.5" y="6" width="17" height="13.5" rx="3" />
      <circle cx="12" cy="12.8" r="3.3" />
      <path d="M8.6 6l1.2-2.2h4.4L15.4 6" />
    </Base>
  )
}

/** Grade de quatro: o modo "Cartaz" da tela Eventos. */
export function IconeGrade(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </Base>
  )
}

/** Cadeado: campo de senha. */
export function IconeCadeado(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <rect x="4.6" y="10.4" width="14.8" height="10.2" rx="2.6" />
      <path d="M8 10.4V7.6a4 4 0 0 1 8 0v2.8" />
    </Base>
  )
}

/** Olho: mostrar a senha. */
export function IconeOlho(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M2.6 12S6 5.6 12 5.6 21.4 12 21.4 12 18 18.4 12 18.4 2.6 12 2.6 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </Base>
  )
}

/** Olho riscado: esconder a senha de novo. */
export function IconeOlhoFechado(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M2.6 12S6 5.6 12 5.6 21.4 12 21.4 12 18 18.4 12 18.4 2.6 12 2.6 12z" />
      <circle cx="12" cy="12" r="2.8" />
      <path d="M4 20 20 4" />
    </Base>
  )
}

/** Seta para a direita: "Entrar →". */
export function IconeSetaDireita(props: PropsIcone) {
  return (
    <Base strokeWidth={2.2} {...props}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Base>
  )
}

// --- sinais ---------------------------------------------------------------

/** Alerta: triângulo. Para aviso de atenção. */
export function IconeAlerta(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M12 8.4v4.8M12 16.8h0" />
      <path d="M10.3 3.9 2.6 17.4A2 2 0 0 0 4.3 20.4h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </Base>
  )
}

export function IconeInfo(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 11v5.2M12 7.8h0" />
    </Base>
  )
}

/** Proibido: evento cancelado. */
export function IconeBloqueio(props: PropsIcone) {
  return (
    <Base strokeWidth={1.8} {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="m6 6 12 12" />
    </Base>
  )
}

export function IconeRelogio(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4V12l3 2" />
    </Base>
  )
}

export function IconePercentual(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M18 6 6 18" />
      <circle cx="7.5" cy="7.5" r="2.2" />
      <circle cx="16.5" cy="16.5" r="2.2" />
    </Base>
  )
}

// --- objetos --------------------------------------------------------------

/** Conta a pagar: recibo de borda serrilhada. */
export function IconeRecibo(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M5 3.6h14v16.8l-2.8-1.6-2.8 1.6-2.8-1.6-2.8 1.6L5 20.4z" />
      <path d="M9 9h6M9 13h4" />
    </Base>
  )
}

export function IconeIngresso(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M3.5 8.6V7a1.8 1.8 0 0 1 1.8-1.8h13.4A1.8 1.8 0 0 1 20.5 7v1.6a2.6 2.6 0 0 0 0 5.2V15.4a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8v-1.6a2.6 2.6 0 0 0 0-5.2z" />
      <path d="M14.2 6v1.6M14.2 11.2v1.6M14.2 16.4V18" />
    </Base>
  )
}

/** Caixa: estoque. */
export function IconeCaixa(props: PropsIcone) {
  return (
    <Base {...props}>
      <path d="M3.8 8 12 3.6 20.2 8v8L12 20.4 3.8 16z" />
      <path d="M3.8 8 12 12.4 20.2 8M12 12.4v8M7.9 5.8l8.2 4.4" />
    </Base>
  )
}

/** Bilheteria na porta. */
export function IconePorta(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M6.2 20.5V4.8a1.3 1.3 0 0 1 1.3-1.3h9a1.3 1.3 0 0 1 1.3 1.3v15.7" />
      <path d="M3.6 20.5h16.8" />
      <circle cx="14.4" cy="12.4" r="0.9" />
    </Base>
  )
}

/** Lista de promoter. */
export function IconeLista(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M9.2 6.6h10.6M9.2 12h10.6M9.2 17.4h10.6" />
      <circle cx="5" cy="6.6" r="1.1" />
      <circle cx="5" cy="12" r="1.1" />
      <circle cx="5" cy="17.4" r="1.1" />
    </Base>
  )
}

export function IconeEnvelope(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <rect x="3.2" y="5.2" width="17.6" height="13.6" rx="2.8" />
      <path d="m4 7 8 6 8-6" />
    </Base>
  )
}

export function IconeDocumento(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M6.5 3.5h7.2l4.3 4.3v11.9a.8.8 0 0 1-.8.8H6.5a.8.8 0 0 1-.8-.8V4.3a.8.8 0 0 1 .8-.8z" />
      <path d="M13.5 3.5v4.4h4.4M9 12.5h6M9 16h4" />
    </Base>
  )
}

export function IconeEscudo(props: PropsIcone) {
  return (
    <Base strokeWidth={1.7} {...props}>
      <path d="M12 3.4 5 6v5.6c0 4.3 3 7.6 7 9 4-1.4 7-4.7 7-9V6z" />
      <path d="m9.2 12 2 2 3.8-4" />
    </Base>
  )
}

export function IconeMoeda(props: PropsIcone) {
  return (
    <Base {...props}>
      <ellipse cx="12" cy="6.6" rx="7.5" ry="3" />
      <path d="M4.5 6.6v10.8c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6.6" />
      <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </Base>
  )
}

export function IconePublico(props: PropsIcone) {
  return <IconePessoas {...props} />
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
