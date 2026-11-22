'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Painel, Selo, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { IconeChevron, IconeMais, IconeMensal } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { BarraDeVidro, DivisorDeBarra } from '@/components/ui/segmentado'
import { useAvisos } from '@/components/ui/avisos'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import {
  atualizar as requisitarAtualizacao,
  buscar,
  criar as requisitarCriacao,
  mensagemDoErro,
  remover as requisitarRemocao,
} from '@/lib/http'
import {
  diferencaEmDias,
  formatarDataCurta,
  formatarMesAno,
  formatarMesCurto,
  hojeISO,
  partesNoTimezone,
  primeiroDiaDoMes,
} from '@/lib/dates'
import { CLASSES_DA_COR, corDeIdentidade } from '@/lib/cores'
import { formatarValorCompacto, razaoEmBps, somarLista, formatarPercentual } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { EventoNaLista } from '@/modules/eventos/types'
import { apurarMes } from '@/modules/relatorios/domain/calculos'
import { situacaoDoMes } from '@/modules/recorrentes/domain/competencia'
import { vencimentoNoMes, vigenteNoMes } from '@/modules/recorrentes/domain/recorrente'
import type { EntradaPagarCompetencia } from '@/modules/recorrentes/schema'
import type { CustoRecorrenteVisivel, PagamentoDeMes } from '@/modules/recorrentes/types'
import { FormularioDeRecorrente } from './formulario-de-recorrente'

export interface MesDaJanela {
  ano: number
  mes: number
}

/**
 * Apuração mensal (design system, tela Mensal).
 *
 * Dois blocos: a SOBRA do mês em vidro (o resultado das festas menos os custos
 * fixos) e, em sólido, os custos fixos que a produziram. Ficam na mesma tela de
 * propósito — a lista não tem sentido sozinha.
 *
 * Toda a aritmética roda no cliente com `apurarMes`, a MESMA função pura que o
 * servidor usa. Trocar de mês nas setas é estado local sobre os doze meses já
 * carregados: sem volta ao servidor, sem indicador de carregamento (seção 7).
 */
export function ApuracaoMensal({
  eventos,
  recorrentesIniciais,
  pagamentosIniciais,
  categorias,
  meses,
  mesCorrente,
  timezone,
  podeEditar,
}: {
  eventos: EventoNaLista[]
  recorrentesIniciais: CustoRecorrenteVisivel[]
  pagamentosIniciais: PagamentoDeMes[]
  categorias: CategoriaVisivel[]
  /** Janela de doze meses, do mais antigo ao corrente. */
  meses: MesDaJanela[]
  mesCorrente: MesDaJanela
  timezone: string
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [selecionado, setSelecionado] = useState(`${mesCorrente.ano}-${mesCorrente.mes}`)
  const [formularioAberto, setFormularioAberto] = useState(false)
  const [emEdicao, setEmEdicao] = useState<CustoRecorrenteVisivel | null>(null)

  const { data: todosOsRecorrentes = recorrentesIniciais } = useQuery({
    queryKey: chaves.recorrentes(),
    queryFn: () => buscar<CustoRecorrenteVisivel[]>('/api/recorrentes?incluirInativos=true'),
    initialData: recorrentesIniciais,
  })
  const pendentes = usePendentesDeExclusao()
  const recorrentes = useMemo(
    () => todosOsRecorrentes.filter((custo) => !pendentes.has(custo.id)),
    [todosOsRecorrentes, pendentes],
  )

  const { data: pagamentos = pagamentosIniciais } = useQuery({
    queryKey: chaves.pagamentosFixos(),
    queryFn: () => buscar<PagamentoDeMes[]>('/api/recorrentes/pagamentos'),
    initialData: pagamentosIniciais,
  })
  const lancamentosPorMes = useMemo(() => {
    const mapa = new Map<string, PagamentoDeMes[]>()
    for (const item of pagamentos) {
      const chave = `${item.custoRecorrenteId}:${item.competencia}`
      mapa.set(chave, [...(mapa.get(chave) ?? []), item])
    }
    return mapa
  }, [pagamentos])

  /** Encerra o mês pelo que falta, ou o dispensa. Otimista, e avisa a fila. */
  const encerrarMes = useMutation({
    mutationFn: ({ custoId, entrada }: { custoId: string; entrada: EntradaPagarCompetencia }) =>
      requisitarCriacao(`/api/recorrentes/${custoId}/pagamentos`, entrada),
    onMutate: async ({ custoId, entrada }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.pagamentosFixos() })
      const anterior = clienteDeQuery.getQueryData<PagamentoDeMes[]>(chaves.pagamentosFixos())
      const pago = entrada.dispensar === true ? null : entrada
      clienteDeQuery.setQueryData<PagamentoDeMes[]>(chaves.pagamentosFixos(), (lista) => [
        ...(lista ?? []),
        {
          id: `otimista-${custoId}-${entrada.competencia}`,
          custoRecorrenteId: custoId,
          competencia: entrada.competencia,
          valorCentavos: pago?.valorCentavos ?? 0,
          dia: pago?.dataPagamento ?? hojeISO(timezone),
          forma: pago?.formaPagamento ?? null,
          quita: true,
        },
      ])
      return { anterior }
    },
    onError: (erro, _entrada, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.pagamentosFixos(), contexto.anterior)
      avisos.falhou('Não consegui registrar', mensagemDoErro(erro))
    },
    onSettled: () => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pagamentosFixos() })
      clienteDeQuery.invalidateQueries({ queryKey: chaves.contasFixas() })
    },
  })

  /** Reabre o mês: tira o lançamento que o encerrou, e os parciais ficam. */
  const reabrirMes = useMutation({
    mutationFn: (pagamentoId: string) => requisitarRemocao(`/api/recorrentes/pagamentos/${pagamentoId}`),
    onMutate: async (pagamentoId) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.pagamentosFixos() })
      const anterior = clienteDeQuery.getQueryData<PagamentoDeMes[]>(chaves.pagamentosFixos())
      clienteDeQuery.setQueryData<PagamentoDeMes[]>(chaves.pagamentosFixos(), (lista) =>
        (lista ?? []).filter((item) => item.id !== pagamentoId),
      )
      return { anterior }
    },
    onError: (erro, _id, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.pagamentosFixos(), contexto.anterior)
      avisos.falhou('Não consegui desfazer', mensagemDoErro(erro))
    },
    onSettled: () => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pagamentosFixos() })
      clienteDeQuery.invalidateQueries({ queryKey: chaves.contasFixas() })
    },
  })

  const corDaCategoria = useMemo(() => {
    const mapa = new Map(categorias.map((categoria) => [categoria.id, categoria.cor]))
    return (id: string, nome: string) => corDeIdentidade(mapa.get(id) ?? null, nome)
  }, [categorias])

  /** Eventos agrupados por mês, uma vez só. */
  const eventosPorMes = useMemo(() => {
    const mapa = new Map<string, EventoNaLista[]>()
    for (const evento of eventos) {
      const partes = partesNoTimezone(evento.dataInicio, timezone)
      const chave = `${partes.ano}-${partes.mes}`
      mapa.set(chave, [...(mapa.get(chave) ?? []), evento])
    }
    return mapa
  }, [eventos, timezone])

  /** A apuração de cada mês da janela — o gráfico precisa de todos os doze. */
  const apuracoes = useMemo(
    () =>
      meses.map(({ ano, mes }) => {
        const doMes = eventosPorMes.get(`${ano}-${mes}`) ?? []
        const fixosDoMes = recorrentes.filter((custo) => vigenteNoMes(custo, ano, mes))
        return {
          ano,
          mes,
          chave: `${ano}-${mes}`,
          fixos: fixosDoMes,
          apuracao: apurarMes(
            doMes.map((evento) => (evento.temRealizado ? evento.realizado : evento.orcado).resultado),
            fixosDoMes.map((custo) => custo.valorCentavos),
          ),
        }
      }),
    [meses, eventosPorMes, recorrentes],
  )

  const indiceAtual = Math.max(
    0,
    apuracoes.findIndex((item) => item.chave === selecionado),
  )
  const atual = apuracoes[indiceAtual] ?? apuracoes.at(-1)

  const barras: BarraDoGrafico[] = apuracoes.map((item) => ({
    id: item.chave,
    rotulo: formatarMesCurto(item.ano, item.mes).split('/')[0] ?? '',
    rotuloCurto: (formatarMesCurto(item.ano, item.mes).split('/')[0] ?? '').slice(0, 1).toUpperCase(),
    valor: item.apuracao.resultadoMensal,
    destaque: item.chave === selecionado,
    titulo: `${formatarMesAno(item.ano, item.mes)}: ${formatarValorCompacto(item.apuracao.resultadoMensal)}`,
  }))

  const salvarStatus = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      requisitarAtualizacao<CustoRecorrenteVisivel>(`/api/recorrentes/${id}`, { ativo }),
    onMutate: async ({ id, ativo }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.recorrentes() })
      const anterior = clienteDeQuery.getQueryData<CustoRecorrenteVisivel[]>(chaves.recorrentes())
      clienteDeQuery.setQueryData<CustoRecorrenteVisivel[]>(chaves.recorrentes(), (lista) =>
        (lista ?? []).map((custo) => (custo.id === id ? { ...custo, ativo } : custo)),
      )
      return { anterior }
    },
    onError: (erro, _entrada, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.recorrentes(), contexto.anterior)
      avisos.falhou('Não consegui salvar', mensagemDoErro(erro))
    },
  })

  // Com Desfazer: excluir custo fixo tira o valor de TODOS os meses (DESAFIOS 2.17).
  const excluirCusto = useExclusaoComDesfazer<CustoRecorrenteVisivel>({
    chave: chaves.recorrentes(),
    url: (id) => `/api/recorrentes/${id}`,
    descrever: (custo) => custo.descricao,
  })

  if (!atual) return null

  const nomeDoMes = formatarMesAno(atual.ano, atual.mes).replace(/ de \d{4}$/, '')
  const anterior = apuracoes[indiceAtual - 1]
  const proximo = apuracoes[indiceAtual + 1]

  function abrirNovo() {
    setEmEdicao(null)
    setFormularioAberto(true)
  }

  // Lista: os vigentes no mês primeiro, na ordem do vencimento; o resto depois.
  const ordenados = [...recorrentes].sort((a, b) => {
    const vigenteA = vigenteNoMes(a, atual.ano, atual.mes) ? 0 : 1
    const vigenteB = vigenteNoMes(b, atual.ano, atual.mes) ? 0 : 1
    if (vigenteA !== vigenteB) return vigenteA - vigenteB
    return (a.diaVencimento ?? 99) - (b.diaVencimento ?? 99)
  })

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Mensal"
        apoio="O que sobra para a produtora depois dos custos que não são de evento"
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={abrirNovo}>
              <IconeMais className="size-4" />
              Novo custo fixo
            </Botao>
          ) : null
        }
      />

      <BarraDeVidro className="self-start">
        <Botao
          variante="fantasma"
          tamanho="icone"
          aria-label="Mês anterior"
          disabled={!anterior}
          onClick={() => anterior && setSelecionado(anterior.chave)}
        >
          <IconeChevron className="size-4 rotate-180" />
        </Botao>
        <span
          aria-live="polite"
          className="segmento-ativo min-w-46 rounded-[var(--raio)] px-4 py-3 text-center text-sm font-semibold text-tinta-forte"
        >
          {formatarMesAno(atual.ano, atual.mes)}
        </span>
        <Botao
          variante="fantasma"
          tamanho="icone"
          aria-label="Próximo mês"
          disabled={!proximo}
          onClick={() => proximo && setSelecionado(proximo.chave)}
        >
          <IconeChevron className="size-4" />
        </Botao>
        <DivisorDeBarra />
        <span className="hidden px-2 text-xs text-tinta3 sm:inline">
          {plural(atual.apuracao.quantidadeDeEventos, 'evento', 'eventos')} ·{' '}
          {plural(atual.fixos.length, 'custo fixo', 'custos fixos')}
        </span>
      </BarraDeVidro>

      <Vidro className="grid gap-8 px-6 py-6 sm:px-7.5 @4xl:grid-cols-2 @4xl:gap-13">
        <Sobra apuracao={atual.apuracao} />
        <GraficoDeBarras barras={barras} legenda="Sobra mensal · doze meses" altura={150} />
      </Vidro>

      <Painel
        titulo="Custos fixos"
        apoio={
          atual.fixos.length > 0
            ? `${plural(atual.fixos.length, 'ativo', 'ativos')} em ${nomeDoMes}`
            : `Nenhum vigente em ${nomeDoMes}`
        }
        acao={
          atual.fixos.length > 0 ? (
            <ComposicaoDosFixos fixos={atual.fixos} corDaCategoria={corDaCategoria} />
          ) : null
        }
      >
        {recorrentes.length === 0 ? (
          <Vazio
            icone={<IconeMensal />}
            titulo="Nenhum custo fixo cadastrado"
            descricao="Aluguel, contador, assinatura de software: o que a produtora paga mesmo no mês sem festa."
            acao={
              podeEditar ? (
                <Botao variante="secundario" onClick={abrirNovo}>
                  Cadastrar o primeiro
                </Botao>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela-leitura w-full">
              <thead>
                <tr>
                  <th className="!pl-6">Custo</th>
                  <th className="w-40">Categoria</th>
                  <th className="w-44">Vencimento</th>
                  <th className="w-36 text-right">Valor</th>
                  <th className="w-14 !pr-4" />
                </tr>
              </thead>
              <tbody>
                {ordenados.map((custo) => (
                  <LinhaDeRecorrente
                    key={custo.id}
                    custo={custo}
                    ano={atual.ano}
                    mes={atual.mes}
                    timezone={timezone}
                    podeEditar={podeEditar}
                    lancamentos={
                      lancamentosPorMes.get(`${custo.id}:${primeiroDiaDoMes(atual.ano, atual.mes)}`) ?? []
                    }
                    aoPagar={(valorCentavos) =>
                      encerrarMes.mutate({
                        custoId: custo.id,
                        entrada: {
                          dispensar: false,
                          competencia: primeiroDiaDoMes(atual.ano, atual.mes),
                          valorCentavos,
                          dataPagamento: hojeISO(timezone),
                          formaPagamento: null,
                          quitar: true,
                        },
                      })
                    }
                    aoDispensar={() =>
                      encerrarMes.mutate({
                        custoId: custo.id,
                        entrada: { dispensar: true, competencia: primeiroDiaDoMes(atual.ano, atual.mes) },
                      })
                    }
                    aoReabrir={(pagamentoId) => reabrirMes.mutate(pagamentoId)}
                    aoEditar={() => {
                      setEmEdicao(custo)
                      setFormularioAberto(true)
                    }}
                    aoAlternarStatus={() => salvarStatus.mutate({ id: custo.id, ativo: !custo.ativo })}
                    aoExcluir={() => excluirCusto(custo.id)}
                  />
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-linha">
                  <th className="px-6 py-4 text-left text-sm font-semibold text-tinta" colSpan={3}>
                    Total mensal
                  </th>
                  <td className="px-4 py-4 text-right">
                    <Valor
                      centavos={-atual.apuracao.custosRecorrentes}
                      className="text-md font-semibold"
                    />
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Painel>

      {formularioAberto ? (
        <FormularioDeRecorrente
          aberto
          categorias={categorias}
          emEdicao={emEdicao}
          timezone={timezone}
          aoFechar={() => {
            setFormularioAberto(false)
            setEmEdicao(null)
          }}
        />
      ) : null}
    </Rota>
  )
}

/**
 * A sobra do mês, em três linhas que somam: festas, menos fixos, e quanto do
 * resultado fica com a produtora. O valor da tela é a DIFERENÇA entre o que as
 * festas deram e o que sobrou — mostrar só o total esconderia justamente isso.
 */
function Sobra({
  apuracao,
}: {
  apuracao: {
    resultadoDosEventos: number
    custosRecorrentes: number
    resultadoMensal: number
    quantidadeDeEventos: number
  }
}) {
  const fica =
    apuracao.resultadoDosEventos > 0
      ? razaoEmBps(apuracao.resultadoMensal, apuracao.resultadoDosEventos)
      : null

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <span className="rotulo">Sobra do mês</span>
      <Valor
        centavos={apuracao.resultadoMensal}
        lucro
        className={cn('cifra text-2xl sm:text-3xl', apuracao.resultadoMensal === 0 && 'text-tinta-forte')}
      />

      <dl className="flex flex-col">
        <LinhaDaConta
          rotulo={
            apuracao.quantidadeDeEventos === 0
              ? 'Nenhum evento no mês'
              : `Resultado de ${plural(apuracao.quantidadeDeEventos, 'evento', 'eventos')}`
          }
        >
          <Valor centavos={apuracao.resultadoDosEventos} className="text-sm font-semibold text-tinta-forte" />
        </LinhaDaConta>
        <LinhaDaConta rotulo="Custos fixos">
          <Valor centavos={-apuracao.custosRecorrentes} className="text-sm font-semibold" />
        </LinhaDaConta>
        <LinhaDaConta rotulo="Fica com a produtora">
          <span className="num text-sm font-semibold text-tinta-forte">
            {fica === null ? '—' : `${formatarPercentual(fica, 1)} do resultado`}
          </span>
        </LinhaDaConta>
      </dl>
    </div>
  )
}

function LinhaDaConta({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/[0.08] py-2.5 last:border-0">
      <dt className="text-sm text-tinta2">{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * De onde vem o custo fixo: total por mês e uma barra empilhada por categoria,
 * na cor de identidade de cada uma.
 */
function ComposicaoDosFixos({
  fixos,
  corDaCategoria,
}: {
  fixos: CustoRecorrenteVisivel[]
  corDaCategoria: (id: string, nome: string) => keyof typeof CLASSES_DA_COR
}) {
  const total = somarLista(fixos.map((custo) => custo.valorCentavos))
  const porCategoria = new Map<string, { nome: string; centavos: number }>()
  for (const custo of fixos) {
    const atual = porCategoria.get(custo.categoriaId) ?? { nome: custo.categoriaNome, centavos: 0 }
    atual.centavos += custo.valorCentavos
    porCategoria.set(custo.categoriaId, atual)
  }
  const grupos = [...porCategoria.entries()].sort((a, b) => b[1].centavos - a[1].centavos)

  return (
    <div className="hidden w-[26rem] flex-col items-end gap-2 sm:flex">
      <span className="text-xs text-tinta3">
        <Valor centavos={total} className="text-sm font-semibold text-tinta-forte" /> por mês
      </span>
      <span className="flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full">
        {grupos.map(([id, grupo]) => (
          <span
            key={id}
            className={cn('h-full', CLASSES_DA_COR[corDaCategoria(id, grupo.nome)].ponto)}
            style={{ width: `${(grupo.centavos / (total || 1)) * 100}%` }}
          />
        ))}
      </span>
      <span className="flex flex-wrap justify-end gap-x-4 gap-y-1 text-2xs text-tinta2">
        {grupos.map(([id, grupo]) => (
          <span key={id} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn('size-2 rounded-[2px]', CLASSES_DA_COR[corDaCategoria(id, grupo.nome)].ponto)}
            />
            {grupo.nome} {Math.round((grupo.centavos / (total || 1)) * 100)}%
          </span>
        ))}
      </span>
    </div>
  )
}

function LinhaDeRecorrente({
  custo,
  ano,
  mes,
  timezone,
  podeEditar,
  lancamentos,
  aoPagar,
  aoDispensar,
  aoReabrir,
  aoEditar,
  aoAlternarStatus,
  aoExcluir,
}: {
  custo: CustoRecorrenteVisivel
  ano: number
  mes: number
  timezone: string
  podeEditar: boolean
  /** O livro deste custo NESTE mês. */
  lancamentos: PagamentoDeMes[]
  aoPagar: (valorCentavos: number) => void
  aoDispensar: () => void
  aoReabrir: (pagamentoId: string) => void
  aoEditar: () => void
  aoAlternarStatus: () => void
  aoExcluir: () => void
}) {
  const noMes = vigenteNoMes(custo, ano, mes)
  const vencimento = vencimentoNoMes(custo.diaVencimento, ano, mes)
  const hoje = hojeISO(timezone)
  const diasAteVencer = vencimento ? diferencaEmDias(hoje, vencimento) : null
  const [anoInicio, mesInicio] = custo.vigenciaInicio.split('-')

  const situacao = situacaoDoMes(custo.valorCentavos, lancamentos)
  const quitacao = lancamentos.find((item) => item.quita && !item.id.startsWith('otimista'))
  /*
   * Mês anterior ao `pagarDesde` sem lançamento não tem situação: ninguém
   * registrou aquele pagamento, e chamar de "em aberto" seria acusar uma dívida
   * que não sabemos se existe.
   */
  const acompanhado =
    noMes && (primeiroDiaDoMes(ano, mes) >= custo.pagarDesde || lancamentos.length > 0)
  const nomeDoMes = formatarMesAno(ano, mes).replace(/ de \d{4}$/, '')

  return (
    <tr className={cn('group', !noMes && 'opacity-55')}>
      <td className="!pl-6">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-base font-semibold text-tinta-forte">{custo.descricao}</span>
          {!custo.ativo ? <Etiqueta tom="apagado">Inativo</Etiqueta> : null}
          {custo.ativo && !noMes ? <Etiqueta tom="apagado">Fora da vigência</Etiqueta> : null}
          {acompanhado ? (
            situacao.dispensado ? (
              <Etiqueta tom="apagado">Não houve</Etiqueta>
            ) : situacao.quitado ? (
              <Etiqueta tom="realizado">Pago</Etiqueta>
            ) : situacao.pagoCentavos > 0 ? (
              <Etiqueta tom="atencao">Pago em parte</Etiqueta>
            ) : vencimento !== null && vencimento < hoje ? (
              <Etiqueta tom="negativo">Vencido</Etiqueta>
            ) : (
              <Etiqueta tom="atencao">Em aberto</Etiqueta>
            )
          ) : null}
        </span>
        <span className="num mt-0.5 block text-xs text-tinta3">
          Desde {mesInicio}/{anoInicio}
          {custo.vigenciaFim ? ` até ${custo.vigenciaFim.slice(5, 7)}/${custo.vigenciaFim.slice(0, 4)}` : ''}
        </span>
      </td>
      <td>
        <span className="inline-flex whitespace-nowrap rounded-[8px] border border-violeta-borda bg-violeta-suave px-2.5 py-1 text-xs font-medium text-previsto">
          {custo.categoriaNome}
        </span>
      </td>
      <td>
        {vencimento ? (
          <span className="flex items-center gap-2">
            <span className="num whitespace-nowrap text-sm text-tinta">
              {formatarDataCurta(vencimento)}
            </span>
            {diasAteVencer === 0 ? <Selo tom="hoje">Hoje</Selo> : null}
            {diasAteVencer === 1 ? <Selo tom="atencao">Amanhã</Selo> : null}
          </span>
        ) : (
          <span className="text-sm text-tinta3">Sem dia fixo</span>
        )}
      </td>
      <td className="text-right">
        <Valor centavos={custo.valorCentavos} className="text-md font-semibold text-tinta-forte" />
      </td>
      <td className="!pr-4 text-right">
        <Menu
          titulo={custo.descricao}
          gatilho={
            <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${custo.descricao}`}>
              <IconeReticencias />
            </Botao>
          }
          itens={[
            ...(noMes && !situacao.quitado
              ? [
                  {
                    rotulo: `Marcar ${nomeDoMes} como pago`,
                    aoEscolher: () => aoPagar(situacao.emAbertoCentavos),
                    desabilitado: !podeEditar || situacao.emAbertoCentavos === 0,
                  },
                  ...(situacao.pagoCentavos === 0
                    ? [
                        {
                          rotulo: `Não houve em ${nomeDoMes}`,
                          aoEscolher: aoDispensar,
                          desabilitado: !podeEditar,
                        },
                      ]
                    : []),
                ]
              : []),
            ...(quitacao
              ? [
                  {
                    rotulo: `Reabrir ${nomeDoMes}`,
                    aoEscolher: () => aoReabrir(quitacao.id),
                    desabilitado: !podeEditar,
                  },
                ]
              : []),
            { rotulo: 'Editar', aoEscolher: aoEditar, desabilitado: !podeEditar },
            {
              rotulo: custo.ativo ? 'Desativar' : 'Reativar',
              aoEscolher: aoAlternarStatus,
              desabilitado: !podeEditar,
            },
            {
              rotulo: 'Excluir',
              aoEscolher: aoExcluir,
              perigo: true,
              desabilitado: !podeEditar,
              motivo:
                'excluir remove o custo de TODOS os meses; para tirar só dos próximos, defina o fim da vigência',
            },
          ]}
        />
      </td>
    </tr>
  )
}
