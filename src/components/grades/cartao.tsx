'use client'

import type { ReactNode } from 'react'

/**
 * Peças compartilhadas pelos cartões de custo e receita no celular.
 *
 * As grades de custo e receita têm o mesmo problema no celular — colunas que
 * não cabem em 390px — e a mesma solução: cartão com rótulo à esquerda e campo
 * à direita, um por linha. Estas duas peças são o que os dois cartões dividem;
 * o resto (quais campos) é específico de cada um.
 */

/**
 * Setas de reordenação. Funcionam em toque e no teclado, ao contrário do
 * arrastar da tabela, que usa HTML5 drag and drop e não existe no celular.
 * Cada seta se desativa na ponta da lista.
 */
export function SetasDeOrdem({
  indice,
  total,
  rotulo,
  aoMover,
  compacta = false,
}: {
  indice: number
  total: number
  rotulo: string
  aoMover: (direcao: -1 | 1) => void
  /**
   * Empilha as setas numa coluna estreita, sem moldura.
   *
   * Existe porque a versão normal são dois botões de 2rem lado a lado, ~59px
   * mesmo com `scale-[0.8]`, e na grade densa ela mora numa coluna de 26px. O
   * excedente não sumia: invadia a coluna vizinha e caía por cima do controle de
   * mover de categoria — dois alvos clicáveis no mesmo pixel, que é pior que
   * botão feio.
   *
   * O alvo de toque continua em 44px pelo pseudo-elemento de `.alvo-de-toque`,
   * então encolher o desenho não encolhe a área clicável no celular.
   */
  compacta?: boolean
}) {
  const classe = compacta
    ? 'alvo-de-toque grid size-4 place-items-center rounded-[var(--raio-pequeno)] leading-none text-tinta3 hover:text-tinta disabled:opacity-25'
    : 'alvo-de-toque grid size-8 place-items-center rounded-[var(--raio)] border border-linha text-tinta3 hover:border-linha-forte hover:text-tinta disabled:opacity-30'
  return (
    <span
      className={
        compacta
          ? 'flex shrink-0 flex-col items-center text-2xs'
          : 'flex shrink-0 items-center gap-1'
      }
    >
      <button
        type="button"
        disabled={indice === 0}
        onClick={() => aoMover(-1)}
        aria-label={`Mover ${rotulo} para cima`}
        className={classe}
      >
        <span aria-hidden>↑</span>
      </button>
      <button
        type="button"
        disabled={indice === total - 1}
        onClick={() => aoMover(1)}
        aria-label={`Mover ${rotulo} para baixo`}
        className={classe}
      >
        <span aria-hidden>↓</span>
      </button>
    </span>
  )
}

/** Uma linha de rótulo + campo, para o cartão do celular. */
export function CampoDoCartao({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-xs text-tinta3">{rotulo}</span>
      <span className="min-w-0 flex-1 text-right">{children}</span>
    </label>
  )
}
