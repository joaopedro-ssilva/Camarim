'use client'

import { useCallback, useMemo, useState } from 'react'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { ReguaDeCor } from '@/components/ui/identidade'
import { agruparPorCategoria } from '@/components/grades/agrupar'
import { CLASSES_DA_COR, corDeIdentidade } from '@/lib/cores'
import { Botao } from '@/components/ui/botao'
import { useCustosDoEvento } from '@/components/grades/usar-custos'
import { distanciaEmDias, formatarData, hojeISO } from '@/lib/dates'
import { aplicarBps, formatarPercentual, somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import type { CustoVisivel } from '@/modules/custos/types'

/**
 * Contas a pagar do evento (seção 8).
 *
 * "Filtro das linhas de custo com status_pagamento = pendente, ordenado por
 * vencimento. Total em aberto. Marcar como pago em um clique, com data de
 * pagamento preenchida com hoje e editável."
 *
 * Duas decisões que valem explicar:
 *
 * 1. Não busca nada. Reusa `useCustosDoEvento`, a mesma chave de cache da
 *    grade. Trocar para esta aba é instantâneo e marcar como pago aqui move a
 *    linha na grade no mesmo quadro — que é o que a seção 9 exige.
 *
 * 2. O que foi pago continua visível numa segunda lista, com a data editável.
 *    Sumir com a linha no clique tira do usuário a chance de corrigir a data e
 *    de desfazer, e "editável" está literalmente no requisito.
 */
export function ContasAPagar({
  eventoId,
  inicial,
  receitaBrutaRealizada,
  receitaBrutaOrcada,
  timezone,
  podeEditar,
}: {
  eventoId: string
  inicial: CustoVisivel[]
  receitaBrutaRealizada: number
  receitaBrutaOrcada: number
  timezone: string
  podeEditar: boolean
}) {
  const { custos, editar } = useCustosDoEvento(eventoId, inicial)
  const hoje = hojeISO(timezone)

  // Fecha os dois valores de receita numa função estável, para o useMemo abaixo
  // declarar honestamente do que depende.
  const valorEmAberto = useCallback(
    (custo: CustoVisivel) => calcularValorEmAberto(custo, receitaBrutaRealizada, receitaBrutaOrcada),
    [receitaBrutaRealizada, receitaBrutaOrcada],
  )

  const { pendentes, pagos, total, vencidos } = useMemo(() => {
    const emAberto = custos.filter((custo) => custo.statusPagamento === 'pendente')
    const quitados = custos.filter((custo) => custo.statusPagamento === 'pago')

    // Sem vencimento vai para o fim: o que tem prazo é mais urgente que o que
    // ninguém datou.
    const ordenados = [...emAberto].sort((a, b) => {
      if (a.dataVencimento === b.dataVencimento) return a.ordem - b.ordem
      if (!a.dataVencimento) return 1
      if (!b.dataVencimento) return -1
      return a.dataVencimento < b.dataVencimento ? -1 : 1
    })

    return {
      pendentes: ordenados,
      pagos: [...quitados].sort((a, b) => (b.dataPagamento ?? '').localeCompare(a.dataPagamento ?? '')),
      total: somarLista(ordenados.map(valorEmAberto)),
      vencidos: ordenados.filter(
        (custo) => custo.dataVencimento !== null && custo.dataVencimento < hoje,
      ).length,
    }
  }, [custos, valorEmAberto, hoje])

  /**
   * Quanto se deve a cada categoria, e o filtro por ela.
   *
   * ## Por que aqui NÃO tem pasta, ao contrário da grade de custos
   *
   * Esta tela é uma fila de pagamento, e a ordem dela é o VENCIMENTO: o que
   * vence primeiro aparece primeiro, vencido em vermelho. Agrupar por categoria
   * substituiria essa ordem pela alfabética dos grupos e enterraria a urgência,
   * que é o motivo da tela existir. Pastas servem para ler orçamento; aqui o
   * usuário não está lendo, está decidindo o que pagar hoje.
   *
   * Então a categoria entra por outro caminho, e responde a outra pergunta —
   * "quanto eu devo para Atração?", que é a pergunta de quem vai negociar:
   *
   *  - uma tira de resumo no topo, uma ficha por categoria com o valor em
   *    aberto, na cor da categoria;
   *  - clicar na ficha FILTRA a lista, sem reordenar nada;
   *  - cada linha ganha uma régua fina na cor, para o olho varrer por categoria
   *    mesmo com o filtro desligado.
   *
   * O total do cabeçalho continua sendo o total de TUDO em aberto, e não o do
   * filtro: número que muda de significado quando se clica num filtro é número
   * que engana.
   */
  const [soDaCategoria, setSoDaCategoria] = useState<string | null>(null)

  const porCategoria = useMemo(
    () =>
      agruparPorCategoria(pendentes).map((grupo) => ({
        ...grupo,
        emAberto: somarLista(grupo.itens.map(({ item }) => valorEmAberto(item))),
      })),
    [pendentes, valorEmAberto],
  )

  const visiveis = useMemo(
    () =>
      soDaCategoria === null
        ? pendentes
        : pendentes.filter((custo) => custo.categoriaId === soDaCategoria),
    [pendentes, soDaCategoria],
  )

  if (custos.length === 0) {
    return (
      <Vazio
        titulo="Nenhum custo lançado"
        descricao="As contas a pagar saem das linhas de custo. Comece pela aba de custos."
      />
    )
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-linha bg-afundado px-3 py-2.5 sm:px-4">
        <span className="text-sm text-tinta2">
          {pendentes.length === 0 ? (
            'tudo pago'
          ) : (
            <>
              {plural(pendentes.length, 'conta em aberto', 'contas em aberto')}
              {vencidos > 0 ? (
                <span className="ml-2 text-negativo">
                  {vencidos === 1 ? '1 vencida' : `${vencidos} vencidas`}
                </span>
              ) : null}
            </>
          )}
        </span>
        <span className="flex items-baseline gap-2">
          <span className="text-xs text-tinta3">Total em aberto</span>
          <Valor centavos={total} destacado className="text-md" />
        </span>
      </div>

      {/*
        A tira de categorias. Só aparece com duas ou mais: com uma, a ficha
        repetiria o total do cabeçalho e o filtro não filtraria nada.
      */}
      {porCategoria.length > 1 ? (
        <div className="flex flex-wrap gap-1.5 border-b border-linha px-3 py-2 sm:px-4">
          <Ficha
            ativa={soDaCategoria === null}
            aoClicar={() => setSoDaCategoria(null)}
            rotulo="Todas"
            centavos={total}
          />
          {porCategoria.map((grupo) => (
            <Ficha
              key={grupo.categoriaId}
              ativa={soDaCategoria === grupo.categoriaId}
              aoClicar={() =>
                setSoDaCategoria(soDaCategoria === grupo.categoriaId ? null : grupo.categoriaId)
              }
              rotulo={grupo.nome}
              centavos={grupo.emAberto}
              cor={CLASSES_DA_COR[corDeIdentidade(grupo.cor, grupo.nome)]}
            />
          ))}
        </div>
      ) : null}

      {pendentes.length === 0 ? (
        <Vazio
          titulo="Nada em aberto"
          descricao="Todos os custos deste evento estão marcados como pagos."
        />
      ) : (
        <ul className="divide-y divide-[var(--linha)]">
          {visiveis.map((custo) => (
            <LinhaEmAberto
              key={custo.id}
              custo={custo}
              valor={valorEmAberto(custo)}
              hoje={hoje}
              podeEditar={podeEditar}
              aoPagar={() =>
                editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pago' } })
              }
              aoMudarVencimento={(data) =>
                editar.mutate({ id: custo.id, mudanca: { dataVencimento: data } })
              }
            />
          ))}
        </ul>
      )}

      {pagos.length > 0 ? (
        <>
          <div className="border-y border-linha bg-afundado px-3 py-1.5 sm:px-4">
            <span className="text-xs text-tinta3">
              {plural(pagos.length, 'conta paga', 'contas pagas')} · a data é editável
            </span>
          </div>
          <ul className="divide-y divide-[var(--linha)]">
            {pagos.map((custo) => (
              <LinhaPaga
                key={custo.id}
                custo={custo}
                valor={valorEmAberto(custo)}
                podeEditar={podeEditar}
                aoMudarData={(data) =>
                  editar.mutate({ id: custo.id, mudanca: { dataPagamento: data } })
                }
                aoDesfazer={() =>
                  editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pendente' } })
                }
              />
            ))}
          </ul>
        </>
      ) : null}
    </div>
  )
}

function LinhaEmAberto({
  custo,
  valor,
  hoje,
  podeEditar,
  aoPagar,
  aoMudarVencimento,
}: {
  custo: CustoVisivel
  valor: number
  hoje: string
  podeEditar: boolean
  aoPagar: () => void
  aoMudarVencimento: (data: string | null) => void
}) {
  const vencida = custo.dataVencimento !== null && custo.dataVencimento < hoje

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5 hover:bg-realce/50 sm:px-4">
      {/* Régua na cor da categoria: deixa varrer a lista por categoria sem
          precisar reordenar nem ligar o filtro. */}
      <ReguaDeCor
        nome={custo.categoriaNome}
        cor={custo.categoriaCor}
        className="h-8 self-stretch"
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium text-tinta">{custo.descricao}</span>
          {/* Neutro, não acento: o acento marca ação e estado ativo, e este chip
              é descrição de como o custo é calculado. Ver a regra 1 da seção 8. */}
          {custo.tipoValor === 'percentual' ? (
            <Etiqueta tom="neutro">{formatarPercentual(custo.percentualBps)} da receita</Etiqueta>
          ) : null}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-tinta3">
          <span>{custo.categoriaNome}</span>
          {custo.pessoaNome ? (
            <>
              <span>·</span>
              <span>{custo.pessoaNome}</span>
            </>
          ) : null}
        </div>
      </div>

      <label className="flex items-center gap-1.5">
        <span className="sr-only">Vencimento de {custo.descricao}</span>
        <input
          type="date"
          value={custo.dataVencimento ?? ''}
          disabled={!podeEditar}
          onChange={(evento) => aoMudarVencimento(evento.target.value || null)}
          className={cn(
            'num rounded-[var(--raio)] border border-transparent bg-transparent px-1.5 py-1',
            'text-xs outline-none hover:border-linha focus:border-acento',
            vencida ? 'text-negativo' : 'text-tinta3',
          )}
        />
        {vencida ? (
          <span className="text-xs text-negativo">
            {distanciaEmDias(custo.dataVencimento!, hoje)}
          </span>
        ) : custo.dataVencimento ? (
          <span className="text-xs text-tinta3">
            {distanciaEmDias(custo.dataVencimento, hoje)}
          </span>
        ) : null}
      </label>

      <Valor centavos={valor} className="w-28 shrink-0 text-right" />

      <Botao
        tamanho="sm"
        variante="secundario"
        disabled={!podeEditar}
        onClick={aoPagar}
        className="shrink-0"
      >
        Pagar
      </Botao>
    </li>
  )
}

function LinhaPaga({
  custo,
  valor,
  podeEditar,
  aoMudarData,
  aoDesfazer,
}: {
  custo: CustoVisivel
  valor: number
  podeEditar: boolean
  aoMudarData: (data: string | null) => void
  aoDesfazer: () => void
}) {
  return (
    <li className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
      <div className="min-w-0 flex-1">
        <span className="text-sm text-tinta2">{custo.descricao}</span>
        <span className="ml-2 text-xs text-tinta3">{custo.categoriaNome}</span>
      </div>

      <label className="flex items-center gap-1.5">
        <span className="sr-only">Data de pagamento de {custo.descricao}</span>
        <span className="text-xs text-tinta3">pago em</span>
        <input
          type="date"
          value={custo.dataPagamento ?? ''}
          disabled={!podeEditar}
          onChange={(evento) => aoMudarData(evento.target.value || null)}
          title={custo.dataPagamento ? formatarData(custo.dataPagamento) : undefined}
          className={cn(
            'num rounded-[var(--raio)] border border-transparent bg-transparent px-1.5 py-1',
            'text-xs text-tinta2 outline-none hover:border-linha focus:border-acento',
          )}
        />
      </label>

      <Valor centavos={valor} className="w-28 shrink-0 text-right text-tinta2" />

      <button
        type="button"
        disabled={!podeEditar}
        onClick={aoDesfazer}
        className={cn(
          'alvo-de-toque shrink-0 px-1.5 text-xs text-tinta3 hover:text-tinta',
          'opacity-0 group-hover:opacity-100 focus:opacity-100 disabled:hidden',
        )}
      >
        desfazer
      </button>
    </li>
  )
}

/**
 * O valor em aberto de uma linha de custo.
 *
 * Custo fixo: o realizado quando já existe, senão o orçado — antes de pagar, o
 * que se sabe é o orçamento. Custo percentual: calculado sobre a receita, com a
 * realizada tendo prioridade sobre a prevista assim que há apuração.
 *
 * Função pura de módulo, fora do componente: é o que permite o useMemo declarar
 * suas dependências sem mentir.
 */
function calcularValorEmAberto(
  custo: CustoVisivel,
  receitaBrutaRealizada: number,
  receitaBrutaOrcada: number,
): number {
  if (custo.tipoValor === 'percentual') {
    const base = receitaBrutaRealizada > 0 ? receitaBrutaRealizada : receitaBrutaOrcada
    return aplicarBps(base, custo.percentualBps)
  }
  return custo.valorRealizadoCentavos ?? custo.valorOrcadoCentavos
}

/**
 * Ficha de categoria: o nome e o quanto se deve nela, clicável como filtro.
 *
 * É um botão de verdade, e não um chip decorativo com `onClick`: precisa de
 * foco por teclado, de `aria-pressed` e de alvo de toque. Filtro que só
 * funciona no mouse deixa a tela pela metade para quem navega por teclado.
 *
 * A cor de identidade tinge o fundo em 14% de alfa; a ficha ATIVA ganha anel no
 * acento, porque "filtro ligado" é estado de ação — e aí o verde é a cor certa,
 * ao contrário da classificação, que usa identidade (seção 8).
 */
function Ficha({
  rotulo,
  centavos,
  ativa,
  aoClicar,
  cor,
}: {
  rotulo: string
  centavos: number
  ativa: boolean
  aoClicar: () => void
  cor?: { faixa: string; texto: string }
}) {
  return (
    <button
      type="button"
      onClick={aoClicar}
      aria-pressed={ativa}
      className={cn(
        'alvo-de-toque flex items-baseline gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1',
        'text-2xs transition-colors duration-[var(--dur-1)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
        cor ? cor.faixa : 'bg-realce',
        ativa ? 'ring-1 ring-inset ring-[var(--acento-borda)]' : 'hover:brightness-125',
      )}
    >
      <span className={cn('font-medium', cor ? cor.texto : 'text-tinta2')}>{rotulo}</span>
      <Valor centavos={centavos} semSimbolo className="num text-2xs text-tinta2" />
    </button>
  )
}
