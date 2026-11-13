'use client'

import type { ReactNode } from 'react'
import { Botao } from '@/components/ui/botao'
import { IconeChevronBaixo, IconeMais } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'
import { Menu, type ItemDeMenu } from '@/components/ui/menu'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import { usePodeCadastrar } from '@/components/providers/permissoes'

/**
 * "Adicionar custo" / "Adicionar receita" que pergunta EM QUAL categoria.
 *
 * Antes o botão criava a linha sempre na primeira categoria da lista — e com
 * a grade em pastas, que é o padrão, a linha nova caía em "Atração" e a coluna
 * de categoria nem aparece dentro da pasta. Quem lançava "Gelo" tinha de achar
 * a linha em Atração e trocar a categoria por um controle escondido.
 *
 * Agora a categoria é a primeira escolha, e a última opção cadastra uma nova
 * sem sair da tela (o formulário de categoria abre por cima, e a linha nasce
 * nela).
 */
export function AdicionarPorCategoria({
  rotulo,
  categorias,
  aoEscolher,
  aoCriarCategoria,
  variante = 'primario',
  tamanho = 'sm',
  className,
  icone = <IconeMais className="size-4" />,
}: {
  rotulo: string
  categorias: CategoriaVisivel[]
  aoEscolher: (categoriaId: string) => void
  aoCriarCategoria: () => void
  variante?: 'primario' | 'secundario'
  tamanho?: 'sm' | 'md'
  className?: string
  icone?: ReactNode
}) {
  // Membro restrito a eventos escolhidos lança com as categorias que existem.
  const podeCadastrar = usePodeCadastrar()
  const itens: ItemDeMenu[] = [
    ...categorias.map((categoria) => ({
      rotulo: categoria.nome,
      icone: <PontoDeCategoria nome={categoria.nome} cor={categoria.cor} />,
      aoEscolher: () => aoEscolher(categoria.id),
    })),
    ...(podeCadastrar
      ? [
          {
            rotulo: 'Nova categoria…',
            icone: <IconeMais />,
            separado: true,
            aoEscolher: aoCriarCategoria,
          },
        ]
      : []),
  ]

  return (
    <Menu
      titulo={categorias.length > 0 ? 'Em qual categoria?' : 'Nenhuma categoria ainda'}
      alinhamento="end"
      itens={itens}
      gatilho={
        <Botao variante={variante} tamanho={tamanho} className={className}>
          {icone}
          {rotulo}
          <IconeChevronBaixo aria-hidden className="size-3.5 opacity-70" />
        </Botao>
      }
    />
  )
}
