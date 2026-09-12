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
}: {
  indice: number
  total: number
  rotulo: string
  aoMover: (direcao: -1 | 1) => void
}) {
  const classe =
    'alvo-de-toque grid size-8 place-items-center rounded-[var(--raio)] border border-linha text-tinta3 hover:border-linha-forte hover:text-tinta disabled:opacity-30'
  return (
    <span className="flex shrink-0 items-center gap-1">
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
