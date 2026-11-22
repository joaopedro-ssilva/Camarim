'use client'

import { Menu, IconeReticencias } from '@/components/ui/menu'

/**
 * As ações SECUNDÁRIAS de uma linha de grade num "⋯", só em aparelho de toque.
 *
 * No mouse, as ações nascem apagadas e acendem no hover da linha. No toque não
 * há hover, e a regra do globals.css (`@media (hover: none)`) as deixa sempre à
 * vista — no tablet, isso era botão de pagar, etiqueta de mover e lixeira em
 * TODA linha, a lixeira a um dedo de distância do valor. Aqui elas vão para um
 * menu: a ação principal da linha ("Pagar", "Receber") continua à vista, e mover
 * e excluir ficam a um toque a mais, com nome por extenso.
 *
 * Quem decide qual dos dois aparece é o CSS (`[@media(hover:none)]`), não um
 * hook: o servidor desenha certo de primeira, sem piscar na hidratação.
 */
export function MenuDaLinhaNoToque({
  rotulo,
  opcoesDeCategoria,
  aoMover,
  aoExcluir,
}: {
  /** "cachê do DJ": vai no título do menu e no nome do botão. */
  rotulo: string
  /** Sem opções (modo Lista), o menu não oferece mover. */
  opcoesDeCategoria?: Array<{ valor: string; rotulo: string }>
  aoMover?: (categoriaId: string) => void
  aoExcluir: () => void
}) {
  const mover =
    opcoesDeCategoria && aoMover
      ? opcoesDeCategoria.map((opcao) => ({
          rotulo: `Mover para ${opcao.rotulo}`,
          aoEscolher: () => aoMover(opcao.valor),
        }))
      : []
  return (
    <Menu
      titulo={rotulo}
      alinhamento="end"
      itens={[...mover, { rotulo: 'Excluir', aoEscolher: aoExcluir, perigo: true }]}
      gatilho={
        <button
          type="button"
          aria-label={`Ações de ${rotulo}`}
          className="alvo-de-toque grid size-8 place-items-center rounded-[8px] text-tinta2 hover:bg-white/[0.06]"
        >
          <IconeReticencias />
        </button>
      }
    />
  )
}
