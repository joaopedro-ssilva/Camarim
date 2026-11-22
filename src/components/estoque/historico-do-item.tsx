'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useCallback, useMemo } from 'react'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { Esqueleto, Etiqueta, Vazio, type TomEtiqueta } from '@/components/ui/basicos'
import { IconeCaixa, IconeLixeira } from '@/components/ui/icones'
import { Modal } from '@/components/ui/modal'
import { formatarDataCurta } from '@/lib/dates'
import { buscar } from '@/lib/http'
import { chaves } from '@/lib/query'
import { comUnidade } from '@/modules/estoque/domain/estoque'
import { ROTULO_MOVIMENTO, type TipoDeMovimento } from '@/modules/estoque/schema'
import type { ItemVisivel, MovimentoVisivel } from '@/modules/estoque/types'

const TOM: Record<TipoDeMovimento, TomEtiqueta> = {
  compra: 'neutro',
  sobra: 'neutro',
  uso: 'neutro',
  perda: 'atencao',
  ajuste: 'apagado',
}

/**
 * O livro de um item, do mais novo para o mais antigo. É aqui que se responde
 * "por que o saldo está assim?". Excluir uma linha oferece Desfazer, como em
 * toda lista do sistema, e o servidor recusa se o saldo ficaria negativo.
 */
export function HistoricoDoItem({
  item,
  podeExcluir,
  aoFechar,
}: {
  item: ItemVisivel
  podeExcluir: boolean
  aoFechar: () => void
}) {
  const clienteDeQuery = useQueryClient()
  const chave = useMemo(() => chaves.movimentosDoItem(item.id), [item.id])
  const { data: movimentos } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<MovimentoVisivel[]>(`/api/estoque/itens/${item.id}/movimentos`),
  })
  const pendentes = usePendentesDeExclusao()

  const urlDoMovimento = useCallback((id: string) => `/api/estoque/movimentos/${id}`, [])
  const descrever = useCallback(
    (linha: MovimentoVisivel) =>
      `${ROTULO_MOVIMENTO[linha.tipo]}: ${comUnidade(Math.abs(linha.quantidade), item.unidade)}`,
    [item.unidade],
  )
  const atualizarSaldo = useCallback(
    () => void clienteDeQuery.invalidateQueries({ queryKey: chaves.estoque() }),
    [clienteDeQuery],
  )
  const excluir = useExclusaoComDesfazer<MovimentoVisivel>({
    chave,
    url: urlDoMovimento,
    descrever,
    depois: atualizarSaldo,
  })

  const visiveis = movimentos?.filter((linha) => !pendentes.has(linha.id))

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={item.nome}
      descricao={`Saldo: ${comUnidade(item.saldo, item.unidade)}`}
      largura="medio"
    >
      {!visiveis ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando o histórico">
          {[0, 1, 2].map((linha) => (
            <Esqueleto key={linha} className="h-12 w-full" />
          ))}
        </div>
      ) : visiveis.length === 0 ? (
        <Vazio
          icone={<IconeCaixa />}
          titulo="Nada lançado ainda"
          descricao="Lance uma compra ou uma contagem para este item começar a ter saldo."
        />
      ) : (
        <ul className="-mx-1 flex flex-col">
          {visiveis.map((linha) => (
            <li key={linha.id} className="group flex items-center gap-3 border-b border-linha-sutil px-1 py-3 last:border-0">
              <span className="w-18 shrink-0 text-xs text-tinta3">{formatarDataCurta(linha.dia)}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <Etiqueta tom={TOM[linha.tipo]}>{ROTULO_MOVIMENTO[linha.tipo]}</Etiqueta>
                  {linha.eventoId && linha.eventoNome ? (
                    <Link href={`/eventos/${linha.eventoId}`} className="truncate text-xs text-tinta2 hover:text-tinta hover:underline">
                      {linha.eventoNome}
                    </Link>
                  ) : null}
                </span>
                {linha.observacao || linha.autorNome ? (
                  <span className="mt-1 block truncate text-xs text-tinta3">
                    {[linha.observacao, linha.autorNome].filter(Boolean).join(' · ')}
                  </span>
                ) : null}
              </span>
              <span className="num shrink-0 text-sm font-semibold text-tinta-forte">
                {linha.quantidade > 0 ? '+' : '−'}
                {Math.abs(linha.quantidade).toLocaleString('pt-BR')}
              </span>
              {podeExcluir ? (
                <button
                  type="button"
                  onClick={() => excluir(linha.id)}
                  aria-label={`Excluir ${ROTULO_MOVIMENTO[linha.tipo]} de ${formatarDataCurta(linha.dia)}`}
                  className="alvo-de-toque grid size-7 shrink-0 place-items-center rounded-[8px] text-tinta3 opacity-0 hover:bg-critico-suave hover:text-critico focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                >
                  <IconeLixeira className="size-4" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
