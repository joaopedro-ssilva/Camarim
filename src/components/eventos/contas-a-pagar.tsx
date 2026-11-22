'use client'

import { useCallback, useMemo, useState } from 'react'
import {
  calcularValorEmAberto,
  LinhaEmAberto,
  LinhaPaga,
} from '@/components/contas/linha-de-conta'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeConfere, IconeRecibo } from '@/components/ui/icones'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { FiltroSimples } from '@/components/ui/selecao'
import { agruparPorCategoria } from '@/components/grades/agrupar'
import { useCustosDoEvento } from '@/components/grades/usar-custos'
import { distanciaEmDias, formatarDataCurta, hojeISO } from '@/lib/dates'
import { somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { usePreferencia } from '@/components/providers/preferencias'
import type { CustoVisivel } from '@/modules/custos/types'

type Visao = 'abertas' | 'pagas' | 'todas'

/**
 * Contas a pagar do evento (design system, "Evento · Contas a pagar").
 *
 * É uma FILA DE PAGAMENTO: a ordem é o vencimento, agrupado por data ("Vencem
 * ter, 20 out"), e não por categoria — agrupar por categoria enterraria a
 * urgência. A categoria entra como filtro.
 *
 * Pagar abre o painel "Registrar pagamento" na própria linha: valor (total ou
 * parcial), data e forma. Parcial deixa a conta em aberto com o
 * restante, sem criar outra linha.
 *
 * Não busca nada: reusa `useCustosDoEvento`, a mesma chave de cache da grade, e
 * pagar aqui move a linha na grade no mesmo quadro (seção 7).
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
  const { custos, editar, registrarPagamento, removerPagamento } = useCustosDoEvento(eventoId, inicial)
  const hoje = hojeISO(timezone)
  const [visao, setVisao] = usePreferencia<Visao>('evento.contas', 'abertas', ['abertas', 'pagas', 'todas'])
  const [soDaCategoria, setSoDaCategoria] = useState<string>('todas')
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set())
  const [pagando, setPagando] = useState<string | null>(null)

  const valorEmAberto = useCallback(
    (custo: CustoVisivel) => calcularValorEmAberto(custo, receitaBrutaRealizada, receitaBrutaOrcada),
    [receitaBrutaRealizada, receitaBrutaOrcada],
  )

  const pendentes = useMemo(
    () =>
      custos
        .filter((custo) => custo.statusPagamento === 'pendente')
        .sort((a, b) => {
          // Sem vencimento vai para o fim: o que tem prazo é mais urgente.
          if (a.dataVencimento === b.dataVencimento) return a.ordem - b.ordem
          if (!a.dataVencimento) return 1
          if (!b.dataVencimento) return -1
          return a.dataVencimento < b.dataVencimento ? -1 : 1
        }),
    [custos],
  )
  const pagos = useMemo(
    () =>
      custos
        .filter((custo) => custo.statusPagamento === 'pago')
        .sort((a, b) => (b.dataPagamento ?? '').localeCompare(a.dataPagamento ?? '')),
    [custos],
  )

  const totalEmAberto = somarLista(pendentes.map(valorEmAberto))
  const categorias = useMemo(() => agruparPorCategoria(custos), [custos])

  const daVisao = (visao === 'abertas' ? pendentes : visao === 'pagas' ? pagos : [...pendentes, ...pagos]).filter(
    (custo) => soDaCategoria === 'todas' || custo.categoriaId === soDaCategoria,
  )

  /** Grupos por data de vencimento, na ordem da fila. */
  const porVencimento = useMemo(() => {
    const grupos: Array<{ data: string | null; itens: CustoVisivel[] }> = []
    for (const custo of daVisao) {
      const chave = custo.statusPagamento === 'pago' ? `pago` : (custo.dataVencimento ?? 'sem-data')
      const ultimo = grupos.at(-1)
      const chaveDoUltimo = ultimo
        ? ultimo.itens[0]?.statusPagamento === 'pago'
          ? 'pago'
          : (ultimo.data ?? 'sem-data')
        : null
      if (ultimo && chaveDoUltimo === chave) ultimo.itens.push(custo)
      else grupos.push({ data: custo.statusPagamento === 'pago' ? null : custo.dataVencimento, itens: [custo] })
    }
    return grupos
  }, [daVisao])

  const selecionadasValidas = pendentes.filter((custo) => selecionadas.has(custo.id))
  const totalSelecionado = somarLista(selecionadasValidas.map(valorEmAberto))

  function alternarSelecao(id: string) {
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(id)) proximas.delete(id)
      else proximas.add(id)
      return proximas
    })
  }

  function pagarSelecionadas() {
    for (const custo of selecionadasValidas) {
      editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pago' } })
    }
    setSelecionadas(new Set())
  }

  if (custos.length === 0) {
    return (
      <section className="solido mt-5 rounded-[var(--raio-grande)]">
        <Vazio
          icone={<IconeRecibo />}
          titulo="Nenhum custo lançado"
          descricao="As contas a pagar saem das linhas de custo. Comece pela aba de custos."
        />
      </section>
    )
  }

  return (
    <section className="solido mt-5 overflow-hidden rounded-[var(--raio-grande)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-linha px-4 py-3.5">
        <div className="vidro-fino rounded-[14px] p-1">
          <ControleSegmentado
            rotulo="Quais contas"
            tamanho="sm"
            valor={visao}
            aoMudar={setVisao}
            opcoes={[
              { valor: 'abertas', rotulo: `Em aberto · ${pendentes.length}` },
              { valor: 'pagas', rotulo: `Pagas · ${pagos.length}` },
              { valor: 'todas', rotulo: 'Todas' },
            ]}
          />
        </div>
        {categorias.length > 1 ? (
          <FiltroSimples
            rotulo="Categoria"
            valor={soDaCategoria}
            aoMudar={setSoDaCategoria}
            className="w-52"
            opcoes={[
              { valor: 'todas', rotulo: 'Todas as categorias' },
              ...categorias.map((grupo) => ({ valor: grupo.categoriaId, rotulo: grupo.nome })),
            ]}
          />
        ) : null}

        <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
          <dl className="flex items-end gap-5">
            <div className="flex flex-col items-end gap-0.5">
              <dt className="text-2xs text-tinta3">Em aberto</dt>
              <dd>
                <Valor
                  centavos={totalEmAberto}
                  className={cn('text-sm font-semibold', totalEmAberto > 0 ? 'text-atencao' : 'text-tinta2')}
                />
              </dd>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <dt className="text-2xs text-tinta3">Selecionadas</dt>
              <dd className="text-sm font-semibold text-tinta-forte">
                {selecionadasValidas.length} · <Valor centavos={totalSelecionado} />
              </dd>
            </div>
          </dl>
          <span aria-hidden className="hidden h-8 w-px bg-linha lg:block" />
          <Botao
            variante="secundario"
            tamanho="sm"
            disabled={!podeEditar || selecionadasValidas.length === 0}
            onClick={pagarSelecionadas}
          >
            Pagar selecionadas
          </Botao>
        </div>
      </div>

      {daVisao.length === 0 ? (
        <Vazio
          icone={<IconeConfere />}
          titulo={visao === 'pagas' ? 'Nenhuma conta paga ainda' : 'Nada em aberto'}
          descricao={
            visao === 'pagas'
              ? 'O que for pago aparece aqui, com a data e a forma de pagamento.'
              : 'Todos os custos deste evento estão pagos.'
          }
        />
      ) : (
        porVencimento.map((grupo, indice) => {
          const pago = grupo.itens[0]?.statusPagamento === 'pago'
          const vencido = grupo.data !== null && grupo.data < hoje
          return (
            <div key={`${grupo.data ?? 'x'}-${indice}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha-sutil bg-white/[0.02] px-5 py-3">
                <span className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-tinta-forte">
                    {pago
                      ? 'Pagas'
                      : grupo.data
                        ? `${vencido ? 'Venceram' : 'Vencem'} ${formatarDataCurta(grupo.data)}`
                        : 'Sem vencimento'}
                  </span>
                  {!pago && grupo.data ? (
                    <Etiqueta tom={vencido ? 'negativo' : 'atencao'} comPonto>
                      {distanciaEmDias(grupo.data, hoje)}
                    </Etiqueta>
                  ) : null}
                </span>
                <span className="text-xs text-tinta3">
                  {plural(grupo.itens.length, 'conta', 'contas')} ·{' '}
                  <Valor
                    centavos={somarLista(grupo.itens.map((custo) => (pago ? (custo.valorPagoCentavos ?? 0) : valorEmAberto(custo))))}
                    className="font-semibold text-tinta-forte"
                  />
                </span>
              </div>
              <ul>
                {grupo.itens.map((custo) =>
                  custo.statusPagamento === 'pago' ? (
                    <LinhaPaga
                      key={custo.id}
                      custo={custo}
                      podeEditar={podeEditar}
                      aoMudarData={(data) =>
                        editar.mutate({ id: custo.id, mudanca: { dataPagamento: data } })
                      }
                      aoDesfazer={() =>
                        editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pendente' } })
                      }
                    />
                  ) : (
                    <LinhaEmAberto
                      key={custo.id}
                      custo={custo}
                      valor={valorEmAberto(custo)}
                      hoje={hoje}
                      podeEditar={podeEditar}
                      selecionada={selecionadas.has(custo.id)}
                      aoSelecionar={() => alternarSelecao(custo.id)}
                      aberta={pagando === custo.id}
                      aoAbrir={() => setPagando(pagando === custo.id ? null : custo.id)}
                      aoConfirmar={(pagamento) => {
                        registrarPagamento.mutate({ id: custo.id, pagamento })
                        setPagando(null)
                      }}
                      aoRemoverPagamento={(pagamentoId) =>
                        removerPagamento.mutate({ custoId: custo.id, pagamentoId })
                      }
                    />
                  ),
                )}
              </ul>
            </div>
          )
        })
      )}
    </section>
  )
}
