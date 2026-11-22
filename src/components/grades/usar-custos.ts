'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAvisos } from '@/components/ui/avisos'
import { useMemo } from 'react'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { restanteDaConta } from '@/modules/custos/domain/pagamento'
import type { EntradaAtualizarCusto, EntradaRegistrarPagamento } from '@/modules/custos/schema'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from './exclusao-adiada'
import type { CustoVisivel } from '@/modules/custos/types'

/**
 * As linhas de custo de um evento e as mutações sobre elas.
 *
 * Existe como hook porque DUAS telas mexem nas mesmas linhas: a grade editável
 * e a aba de contas a pagar. Se cada uma tivesse a própria mutação otimista,
 * marcar como pago numa não moveria a outra até a revalidação — e a regra de
 * aceite da seção 9 não admite esse atraso.
 *
 * Com o hook, as duas assinam a mesma chave de cache: marcar pago em contas a
 * pagar move a linha na grade no mesmo quadro, sem ida ao servidor.
 */
export function useCustosDoEvento(eventoId: string, inicial: CustoVisivel[]) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.custosDoEvento(eventoId)

  const { data: todosOsCustos = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<CustoVisivel[]>(`/api/custos?eventoId=${eventoId}`),
    initialData: inicial,
  })
  // Linha com exclusão marcada (e ainda desfazível) não aparece, nem se o
  // servidor a devolver numa busca: ela ainda existe lá (exclusao-adiada.ts).
  const pendentes = usePendentesDeExclusao()
  const custos = useMemo(
    () => (pendentes.size ? todosOsCustos.filter((custo) => !pendentes.has(custo.id)) : todosOsCustos),
    [todosOsCustos, pendentes],
  )

  /**
   * PATCH de uma linha, com atualização otimista.
   * A linha muda na tela antes da resposta; se o servidor recusar, ela volta ao
   * estado anterior e o aviso diz o porquê.
   */
  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: EntradaAtualizarCusto }) =>
      atualizar<CustoVisivel>(`/api/custos/${id}`, mudanca),
    onMutate: async ({ id, mudanca }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<CustoVisivel[]>(chave)
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === id ? aplicarLocalmente(linha, mudanca) : linha)),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui salvar essa linha', mensagemDoErro(erro))
    },
    onSuccess: (linhaSalva) => {
      // Substitui pelo que o servidor confirmou: ele pode ter completado campos
      // (a data de pagamento de hoje, no fuso da organização, por exemplo).
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === linhaSalva.id ? linhaSalva : linha)),
      )
    },
  })

  /**
   * Registrar pagamento (valor, data, forma, comprovante). Otimista como o
   * resto: a conta sai da fila de em aberto no mesmo quadro quando quita.
   */
  const registrarPagamento = useMutation({
    mutationFn: ({ id, pagamento }: { id: string; pagamento: EntradaRegistrarPagamento }) =>
      criar<CustoVisivel>(`/api/custos/${id}/pagamento`, pagamento),
    onMutate: async ({ id, pagamento }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<CustoVisivel[]>(chave)
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => {
          if (linha.id !== id) return linha
          const pago = (linha.valorPagoCentavos ?? 0) + pagamento.valorCentavos
          return {
            ...linha,
            valorPagoCentavos: pago,
            formaPagamento: pagamento.formaPagamento ?? null,
            comprovanteNome: pagamento.comprovanteNome ?? linha.comprovanteNome,
            pagamentos: [
              ...linha.pagamentos,
              {
                id: `otimista-${linha.pagamentos.length}`,
                valorCentavos: pagamento.valorCentavos,
                dia: pagamento.dataPagamento,
                forma: pagamento.formaPagamento ?? null,
                quita: pagamento.quitar,
              },
            ],
            ...(pagamento.quitar
              ? { statusPagamento: 'pago' as const, dataPagamento: pagamento.dataPagamento }
              : {}),
          }
        }),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui registrar o pagamento', mensagemDoErro(erro))
    },
    onSuccess: (linhaSalva) => {
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === linhaSalva.id ? linhaSalva : linha)),
      )
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pendencias() })
    },
  })

  /** Tira um lançamento do livro. A conta volta para em aberto com o que sobrou. */
  const removerPagamento = useMutation({
    mutationFn: ({ pagamentoId }: { custoId: string; pagamentoId: string }) =>
      remover<CustoVisivel>(`/api/custos/pagamentos/${pagamentoId}`),
    onMutate: async ({ custoId, pagamentoId }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<CustoVisivel[]>(chave)
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) =>
          linha.id === custoId ? semPagamento(linha, (item) => item.id === pagamentoId) : linha,
        ),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui remover o pagamento', mensagemDoErro(erro))
    },
    onSuccess: (linhaSalva) => {
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === linhaSalva.id ? linhaSalva : linha)),
      )
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pendencias() })
    },
  })

  const adicionar = useMutation({
    mutationFn: (categoriaId: string) =>
      criar<CustoVisivel>('/api/custos', {
        eventoId,
        categoriaId,
        descricao: 'novo custo',
        tipoValor: 'fixo',
        valorOrcadoCentavos: 0,
      }),
    onSuccess: (nova) => {
      clienteDeQuery.setQueryData<CustoVisivel[]>(chave, (atual) => [...(atual ?? []), nova])
    },
    onError: (erro) => avisos.falhou('não consegui adicionar', mensagemDoErro(erro)),
  })

  /** Some na hora; vai ao servidor seis segundos depois, se ninguém desfizer. */
  const excluir = useExclusaoComDesfazer<CustoVisivel>({
    chave,
    url: (id) => `/api/custos/${id}`,
    descrever: (custo) => custo.descricao || 'custo sem descrição',
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/custos/ordem', { eventoId, ids }),
    onError: (erro) => {
      clienteDeQuery.invalidateQueries({ queryKey: chave })
      avisos.falhou('não consegui reordenar', mensagemDoErro(erro))
    },
  })

  /** Aplica uma nova ordem no cache antes de confirmar no servidor. */
  function reordenarLocalmente(reordenados: CustoVisivel[]) {
    clienteDeQuery.setQueryData(chave, reordenados)
    reordenar.mutate(reordenados.map((linha) => linha.id))
  }

  /**
   * Move uma linha uma posição para cima ou para baixo.
   *
   * É o reordenar que FUNCIONA em toque: o arrastar da grade usa HTML5 drag and
   * drop, que não existe no celular. Duas setas resolvem sem biblioteca, saem de
   * graça no teclado e são o alvo de toque que a versão em cards precisava.
   */
  function mover(indice: number, direcao: -1 | 1) {
    const destino = indice + direcao
    if (destino < 0 || destino >= custos.length) return
    const reordenados = [...custos]
    const [movida] = reordenados.splice(indice, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    reordenarLocalmente(reordenados)
  }

  return {
    custos,
    editar,
    registrarPagamento,
    removerPagamento,
    adicionar,
    excluir,
    reordenarLocalmente,
    mover,
  }
}

/** A linha sem os lançamentos escolhidos, e de volta a "em aberto". */
function semPagamento(
  linha: CustoVisivel,
  sai: (pagamento: CustoVisivel['pagamentos'][number]) => boolean,
): CustoVisivel {
  const pagamentos = linha.pagamentos
    .filter((pagamento) => !sai(pagamento))
    .map((pagamento) => ({ ...pagamento, quita: false }))
  return {
    ...linha,
    pagamentos,
    statusPagamento: 'pendente',
    dataPagamento: null,
    valorPagoCentavos: pagamentos.length
      ? somarLista(pagamentos.map((pagamento) => pagamento.valorCentavos))
      : null,
    formaPagamento: pagamentos.at(-1)?.forma ?? null,
  }
}

/**
 * Aplica a mudança na linha em memória, para a atualização otimista mostrar
 * exatamente o que o servidor vai gravar — inclusive as coerências (trocar o
 * tipo de valor zera o lado que deixou de valer; pagar sem data recebe hoje).
 */
function aplicarLocalmente(linha: CustoVisivel, mudanca: EntradaAtualizarCusto): CustoVisivel {
  const nova: CustoVisivel = { ...linha }

  if (mudanca.categoriaId !== undefined) nova.categoriaId = mudanca.categoriaId
  if (mudanca.pessoaId !== undefined) nova.pessoaId = mudanca.pessoaId ?? null
  if (mudanca.descricao !== undefined) nova.descricao = mudanca.descricao
  if (mudanca.valorOrcadoCentavos !== undefined) {
    nova.valorOrcadoCentavos = mudanca.valorOrcadoCentavos
  }
  if (mudanca.percentual !== undefined) {
    nova.percentualBps = Math.round(Number(String(mudanca.percentual).replace(',', '.')) * 100)
  }
  if (mudanca.valorRealizadoCentavos !== undefined) {
    nova.valorRealizadoCentavos = mudanca.valorRealizadoCentavos ?? null
  }
  if (mudanca.dataVencimento !== undefined) nova.dataVencimento = mudanca.dataVencimento ?? null

  if (mudanca.tipoValor !== undefined && mudanca.tipoValor !== linha.tipoValor) {
    nova.tipoValor = mudanca.tipoValor
    if (mudanca.tipoValor === 'fixo') {
      nova.percentualBps = 0
    } else {
      nova.valorOrcadoCentavos = 0
      // Custo percentual não tem realizado digitado: ele é calculado sobre a
      // receita realizada. Ver relatorios/domain/calculos.ts.
      nova.valorRealizadoCentavos = null
    }
  }

  if (mudanca.statusPagamento !== undefined) {
    nova.statusPagamento = mudanca.statusPagamento
    nova.dataPagamento =
      mudanca.statusPagamento === 'pago'
        ? (mudanca.dataPagamento ?? linha.dataPagamento ?? hojeAproximado())
        : null
    // Mesma coerência do service: pagar quita o que falta, desmarcar tira só o
    // lançamento que quitou. Os parciais continuam no livro.
    if (mudanca.statusPagamento === 'pago' && linha.statusPagamento !== 'pago') {
      const restante = restanteDaConta(linha, linha.valorPagoCentavos ?? 0)
      if (restante !== null && restante > 0) {
        nova.valorPagoCentavos = (linha.valorPagoCentavos ?? 0) + restante
        nova.pagamentos = [
          ...linha.pagamentos,
          {
            id: `otimista-${linha.pagamentos.length}`,
            valorCentavos: restante,
            dia: nova.dataPagamento ?? hojeAproximado(),
            forma: null,
            quita: true,
          },
        ]
      }
    } else if (mudanca.statusPagamento === 'pendente' && linha.statusPagamento === 'pago') {
      const { pagamentos, valorPagoCentavos, formaPagamento } = semPagamento(
        linha,
        (pagamento) => pagamento.quita,
      )
      nova.pagamentos = pagamentos
      nova.valorPagoCentavos = valorPagoCentavos
      nova.formaPagamento = formaPagamento
    }
  } else if (mudanca.dataPagamento !== undefined && linha.statusPagamento === 'pago') {
    nova.dataPagamento = mudanca.dataPagamento
  }

  return nova
}

/**
 * Palpite otimista para a data de pagamento. O valor que FICA é o que o
 * servidor devolve, calculado no fuso da organização — o relógio do navegador
 * pode estar em outro fuso e não decide nada aqui.
 */
function hojeAproximado(): string {
  const agora = new Date()
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(
    agora.getDate(),
  ).padStart(2, '0')}`
}
