'use client'

import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { mensagemDoErro, remover } from '@/lib/http'

/**
 * Excluir com "Desfazer", em vez de diálogo de confirmação.
 *
 * A linha some da tela NA HORA (otimista, seção 7). A exclusão de verdade só vai
 * ao servidor depois de ESPERA ms; até lá o aviso oferece "Desfazer", que põe a
 * linha de volta onde estava. É o padrão de quem erra um clique: confirmar toda
 * exclusão cansa e ensina a clicar "sim" sem ler; desfazer não pergunta nada.
 *
 * Três decisões, todas por um motivo que já aconteceu ou aconteceria:
 *
 *  1. O relógio mora FORA do componente (este módulo). Quem exclui e troca de
 *     aba, ou de tela, não pode ter a exclusão cancelada por desmontagem.
 *  2. Linha pendente fica escondida de QUALQUER leitura (`usePendentesDeExclusao`).
 *     Se uma busca do servidor chegar nesses segundos, a linha — que ainda
 *     existe lá — voltaria à tela sozinha.
 *  3. Fechar a aba no meio da espera dispara as pendentes no `pagehide`, com
 *     `keepalive`. Sem isso a linha "excluída" reapareceria na próxima visita.
 */
const ESPERA = 6500

interface Pendente {
  url: string
  relogio: ReturnType<typeof setTimeout>
}

const pendentes = new Map<string, Pendente>()
let instantaneo: ReadonlySet<string> = new Set()
const ouvintes = new Set<() => void>()

function publicar() {
  instantaneo = new Set(pendentes.keys())
  for (const ouvinte of ouvintes) ouvinte()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    for (const [, pendente] of pendentes) {
      clearTimeout(pendente.relogio)
      void fetch(pendente.url, { method: 'DELETE', keepalive: true, credentials: 'same-origin' })
    }
    pendentes.clear()
  })
}

/** Ids com exclusão marcada e ainda não enviada: as telas os escondem. */
export function usePendentesDeExclusao(): ReadonlySet<string> {
  return useSyncExternalStore(
    (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
    () => instantaneo,
    () => instantaneo,
  )
}

export function useExclusaoComDesfazer<T extends { id: string }>({
  chave,
  url,
  descrever,
  depois,
  lente,
}: {
  /** A chave de cache da lista de onde a linha sai. */
  chave: QueryKey
  url: (id: string) => string
  /** "cachê do DJ" — vai no aviso, para a pessoa saber o que saiu. */
  descrever: (linha: T) => string
  /** Depois de o servidor confirmar: para atualizar o que dependia da linha. */
  depois?: () => void
  /**
   * Quando a lista mora DENTRO do dado em cache (o cronograma guarda
   * `{ campanha, posts }`): como ler a lista e como devolvê-la ao objeto.
   */
  lente?: { ler: (dados: unknown) => T[]; escrever: (dados: unknown, lista: T[]) => unknown }
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  return useCallback(
    (id: string) => {
      const ler = (dados: unknown): T[] => (lente ? lente.ler(dados) : ((dados as T[] | undefined) ?? []))
      const trocar = (mudar: (lista: T[]) => T[]) =>
        clienteDeQuery.setQueryData(chave, (atual: unknown) => {
          const nova = mudar(ler(atual))
          return lente ? lente.escrever(atual, nova) : nova
        })

      const lista = ler(clienteDeQuery.getQueryData(chave))
      const posicao = lista.findIndex((linha) => linha.id === id)
      const linha = lista[posicao]
      if (!linha || pendentes.has(id)) return

      const devolver = () =>
        trocar((base) => {
          if (base.some((item) => item.id === id)) return base
          const copia = [...base]
          copia.splice(Math.min(posicao, copia.length), 0, linha)
          return copia
        })

      trocar((base) => base.filter((item) => item.id !== id))

      const relogio = setTimeout(async () => {
        pendentes.delete(id)
        publicar()
        try {
          await remover(url(id))
          depois?.()
        } catch (erro) {
          devolver()
          avisos.falhou('Não consegui excluir', mensagemDoErro(erro))
        }
      }, ESPERA)
      pendentes.set(id, { url: url(id), relogio })
      publicar()

      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Linha excluída',
        detalhe: descrever(linha),
        acao: {
          texto: 'Desfazer',
          executar: () => {
            const pendente = pendentes.get(id)
            if (!pendente) return
            clearTimeout(pendente.relogio)
            pendentes.delete(id)
            publicar()
            devolver()
          },
        },
      })
    },
    [clienteDeQuery, chave, url, descrever, depois, lente, avisos],
  )
}
