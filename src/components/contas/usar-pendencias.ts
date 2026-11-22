'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover } from '@/lib/http'
import { chaves } from '@/lib/query'
import type { EntradaAtualizarCusto, EntradaRegistrarPagamento } from '@/modules/custos/schema'
import type { PendenciaVisivel } from '@/modules/custos/types'
import { reidratarPendencia, type PendenciaSerializada } from '@/modules/custos/wire'

/**
 * A fila de pagamento da organização e as mutações sobre ela.
 *
 * É gêmeo de `grades/usar-custos.ts` e não substituto: aquele é por evento, com
 * a chave da grade; este é por organização, com a chave da fila. O que os dois
 * têm em comum é a linha que mudam — a MESMA linha de `custo_evento`.
 *
 * Daí a única regra que importa aqui: **toda mutação invalida também a chave
 * do evento daquela conta.** Pagar o DJ na fila da organização tem de mover a
 * linha na grade de custos daquele evento; sem a invalidação, quem pagasse aqui
 * e abrisse o evento em seguida veria a conta ainda em aberto, com os 60s de
 * `staleTime` a favor do erro.
 *
 * A invalidação não é otimista de propósito. A linha já mudou nesta tela, no
 * mesmo quadro; a outra tela, se estiver em cache, recarrega em segundo plano.
 * Mexer no cache da grade daqui exigiria reconstruir `CustoVisivel` a partir da
 * pendência, e duas verdades sobre a mesma linha é exatamente o que
 * `usar-custos.ts` existe para evitar.
 */
export function usePendencias(inicial: PendenciaVisivel[]) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.pendencias()

  const { data: contas = inicial } = useQuery({
    queryKey: chave,
    queryFn: async () =>
      (await buscar<PendenciaSerializada[]>('/api/custos/pendencias')).map(reidratarPendencia),
    initialData: inicial,
  })

  /**
   * Invalida a grade e o resumo do evento cuja conta mudou.
   *
   * Recebe o `eventoId` de quem chama, e nao o procura em `contas`: quando
   * chega aqui a linha JA saiu do cache, e `contas` e o retrato do render que
   * criou a mutacao. Procurar ali as vezes acha e as vezes nao, dependendo de
   * quando o React re-renderizou — bug que aparece um clique em dez.
   */
  function avisarOEvento(eventoId: string | undefined) {
    if (!eventoId) return
    clienteDeQuery.invalidateQueries({
      queryKey: chaves.custosDoEvento(eventoId),
    })
    clienteDeQuery.invalidateQueries({
      queryKey: chaves.resumoDoEvento(eventoId),
    })
  }

  /**
   * Marcar como paga (ou desfazer). Otimista: a conta sai da fila no mesmo
   * quadro. A fila só mostra pendências, então quitar REMOVE a linha daqui —
   * diferente da aba do evento, onde ela migra para "Pagas".
   */
  const marcar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: EntradaAtualizarCusto }) =>
      atualizar(`/api/custos/${id}`, mudanca),
    onMutate: async ({ id, mudanca }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<PendenciaVisivel[]>(chave)
      const eventoId = anterior?.find((linha) => linha.id === id)?.eventoId
      if (mudanca.statusPagamento === 'pago') {
        clienteDeQuery.setQueryData<PendenciaVisivel[]>(chave, (atual) =>
          (atual ?? []).filter((linha) => linha.id !== id),
        )
      }
      return { anterior, eventoId }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui marcar essa conta', mensagemDoErro(erro))
    },
    onSuccess: (_dados, _variaveis, contexto) => {
      avisarOEvento(contexto?.eventoId)
      clienteDeQuery.invalidateQueries({ queryKey: chave })
    },
  })

  /**
   * Registrar pagamento com valor, data e forma. Quitar tira da fila; parcial
   * mantém a linha com o restante em aberto.
   */
  const registrarPagamento = useMutation({
    mutationFn: ({ id, pagamento }: { id: string; pagamento: EntradaRegistrarPagamento }) =>
      criar(`/api/custos/${id}/pagamento`, pagamento),
    onMutate: async ({ id, pagamento }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<PendenciaVisivel[]>(chave)
      const eventoId = anterior?.find((linha) => linha.id === id)?.eventoId
      clienteDeQuery.setQueryData<PendenciaVisivel[]>(chave, (atual) => {
        if (pagamento.quitar) return (atual ?? []).filter((linha) => linha.id !== id)
        return (atual ?? []).map((linha) =>
          linha.id === id
            ? {
                ...linha,
                valorPagoCentavos: (linha.valorPagoCentavos ?? 0) + pagamento.valorCentavos,
                formaPagamento: pagamento.formaPagamento ?? null,
                pagamentos: [
                  ...linha.pagamentos,
                  {
                    id: `otimista-${linha.pagamentos.length}`,
                    valorCentavos: pagamento.valorCentavos,
                    dia: pagamento.dataPagamento,
                    forma: pagamento.formaPagamento ?? null,
                    quita: false,
                  },
                ],
                valorEmAbertoCentavos: Math.max(
                  0,
                  linha.valorEmAbertoCentavos - pagamento.valorCentavos,
                ),
              }
            : linha,
        )
      })
      return { anterior, eventoId }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui registrar o pagamento', mensagemDoErro(erro))
    },
    onSuccess: (_dados, _variaveis, contexto) => {
      avisarOEvento(contexto?.eventoId)
      clienteDeQuery.invalidateQueries({ queryKey: chave })
    },
  })

  /** Tira um lançamento da conta. O restante em aberto cresce na hora. */
  const removerPagamento = useMutation({
    mutationFn: ({ pagamentoId }: { contaId: string; pagamentoId: string }) =>
      remover(`/api/custos/pagamentos/${pagamentoId}`),
    onMutate: async ({ contaId, pagamentoId }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<PendenciaVisivel[]>(chave)
      const eventoId = anterior?.find((linha) => linha.id === contaId)?.eventoId
      clienteDeQuery.setQueryData<PendenciaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => {
          if (linha.id !== contaId) return linha
          const sai = linha.pagamentos.find((item) => item.id === pagamentoId)?.valorCentavos ?? 0
          const pagamentos = linha.pagamentos.filter((item) => item.id !== pagamentoId)
          const pago = (linha.valorPagoCentavos ?? 0) - sai
          return {
            ...linha,
            pagamentos,
            valorPagoCentavos: pagamentos.length ? pago : null,
            valorEmAbertoCentavos:
              linha.tipoValor === 'fixo' ? linha.valorEmAbertoCentavos + sai : 0,
          }
        }),
      )
      return { anterior, eventoId }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui remover o pagamento', mensagemDoErro(erro))
    },
    onSuccess: (_dados, _variaveis, contexto) => {
      avisarOEvento(contexto?.eventoId)
      clienteDeQuery.invalidateQueries({ queryKey: chave })
    },
  })

  return { contas, marcar, registrarPagamento, removerPagamento }
}
