'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAvisos } from '@/components/ui/avisos'
import { buscar, criar, mensagemDoErro, remover } from '@/lib/http'
import { chaves } from '@/lib/query'
import type { EntradaPagarCompetencia } from '@/modules/recorrentes/schema'
import type { ContaFixaVisivel } from '@/modules/recorrentes/types'

interface PagarConta {
  custoId: string
  entrada: EntradaPagarCompetencia
  /** Quanto falta, para saber se esta conta sai da fila sem esperar o servidor. */
  emAberto: number
}

/**
 * Os meses de custo fixo em aberto e as mutações sobre eles.
 *
 * Gêmeo de `usar-pendencias.ts`, com chave própria: a linha daqui não existe no
 * banco, nasce da vigência e do livro. Toda escrita invalida também o livro do
 * Mensal, para o "Pago" aparecer lá sem recarregar.
 */
export function useContasFixas(inicial: ContaFixaVisivel[]) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.contasFixas()

  const { data: contas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ContaFixaVisivel[]>('/api/recorrentes/contas'),
    initialData: inicial,
  })

  function aoTerminar() {
    clienteDeQuery.invalidateQueries({ queryKey: chave })
    clienteDeQuery.invalidateQueries({ queryKey: chaves.pagamentosFixos() })
  }

  const pagar = useMutation({
    mutationFn: ({ custoId, entrada }: PagarConta) =>
      criar(`/api/recorrentes/${custoId}/pagamentos`, entrada),
    onMutate: async ({ custoId, entrada, emAberto }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ContaFixaVisivel[]>(chave)
      const daLinha = `${custoId}:${entrada.competencia}`
      // Dispensar não tem valor: a conta só sai da fila.
      const parcial =
        entrada.dispensar !== true && !entrada.quitar && entrada.valorCentavos < emAberto
          ? entrada
          : null

      clienteDeQuery.setQueryData<ContaFixaVisivel[]>(chave, (atual) => {
        if (!parcial) return (atual ?? []).filter((conta) => conta.chave !== daLinha)
        return (atual ?? []).map((conta) =>
          conta.chave === daLinha
            ? {
                ...conta,
                pagoCentavos: conta.pagoCentavos + parcial.valorCentavos,
                emAbertoCentavos: Math.max(0, conta.emAbertoCentavos - parcial.valorCentavos),
                pagamentos: [
                  ...conta.pagamentos,
                  {
                    id: `otimista-${conta.pagamentos.length}`,
                    valorCentavos: parcial.valorCentavos,
                    dia: parcial.dataPagamento,
                    forma: parcial.formaPagamento ?? null,
                    quita: false,
                  },
                ],
              }
            : conta,
        )
      })
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui registrar o pagamento', mensagemDoErro(erro))
    },
    onSettled: aoTerminar,
  })

  const removerPagamento = useMutation({
    mutationFn: ({ pagamentoId }: { contaChave: string; pagamentoId: string }) =>
      remover(`/api/recorrentes/pagamentos/${pagamentoId}`),
    onMutate: async ({ contaChave, pagamentoId }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ContaFixaVisivel[]>(chave)
      clienteDeQuery.setQueryData<ContaFixaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((conta) => {
          if (conta.chave !== contaChave) return conta
          const sai = conta.pagamentos.find((item) => item.id === pagamentoId)?.valorCentavos ?? 0
          return {
            ...conta,
            pagoCentavos: conta.pagoCentavos - sai,
            emAbertoCentavos: conta.emAbertoCentavos + sai,
            pagamentos: conta.pagamentos.filter((item) => item.id !== pagamentoId),
          }
        }),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui remover o pagamento', mensagemDoErro(erro))
    },
    onSettled: aoTerminar,
  })

  return { contas, pagar, removerPagamento }
}
