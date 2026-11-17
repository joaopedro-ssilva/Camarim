'use client'

import { IconeEtiqueta } from '@/components/ui/icones'
import { Menu } from '@/components/ui/menu'

/**
 * "Mover para outra categoria", na coluna de ações das grades agrupadas.
 *
 * Era um `<select>` de 6rem com "Mover…" escrito. Na coluna de ações ele
 * disputava espaço com "Pagar"/"Receber" e a lixeira, e num notebook de 1280 a
 * 1366 px os três não cabiam: a coluna é a única sem largura (table-layout fixo,
 * CLAUDE.md seção 8), o conteúdo dela é alinhado à direita e, sem folga,
 * transbordava PARA A ESQUERDA, por cima da Situação. Como botão de ícone de
 * 28px com o menu do sistema por trás, a mesma ação cabe — e continua
 * acessível por teclado, com o nome no aria-label.
 */
export function MoverParaCategoria({
  rotulo,
  opcoes,
  aoMover,
}: {
  /** Para o leitor de tela: "Mover cachê do DJ para outra categoria". */
  rotulo: string
  opcoes: Array<{ valor: string; rotulo: string }>
  aoMover: (categoriaId: string) => void
}) {
  return (
    <Menu
      titulo="Mover para"
      alinhamento="end"
      itens={opcoes.map((opcao) => ({ rotulo: opcao.rotulo, aoEscolher: () => aoMover(opcao.valor) }))}
      gatilho={
        <button
          type="button"
          aria-label={rotulo}
          title="Mover para outra categoria"
          className="grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-tinta"
        >
          <IconeEtiqueta className="size-4" />
        </button>
      }
    />
  )
}
