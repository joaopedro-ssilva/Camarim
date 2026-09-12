'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { BarraDeFiltros, CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { IconeMais } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { FiltroSimples } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar as requisitarAtualizacao, buscar, mensagemDoErro, remover } from '@/lib/http'
import { formatarDataCurta, formatarMesAno, formatarMesCurto, partesNoTimezone } from '@/lib/dates'
import { formatarValorCompacto } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { EventoNaLista } from '@/modules/eventos/types'
import { apurarMes } from '@/modules/relatorios/domain/calculos'
import {
  descreverVigencia,
  vencimentoNoMes,
  vigenteNoMes,
} from '@/modules/recorrentes/domain/recorrente'
import type { CustoRecorrenteVisivel } from '@/modules/recorrentes/types'
import { FormularioDeRecorrente } from './formulario-de-recorrente'

export interface MesDaJanela {
  ano: number
  mes: number
}

/**
 * Apuração mensal (fase 8).
 *
 * Dois blocos: o resultado do mês depois dos custos fixos, e a lista dos custos
 * fixos que o produziram. Eles ficam na mesma tela de propósito — a lista de
 * custos recorrentes não tem sentido sozinha, e separá-la em outra rota
 * obrigaria a navegar para entender de onde saiu o número de cima.
 *
 * Toda a aritmética do mês roda no cliente com `apurarMes`, a MESMA função pura
 * que o servidor usa. Trocar de mês é estado local sobre os doze meses já
 * carregados: sem volta ao servidor, sem indicador de carregamento (seção 9).
 */
export function ApuracaoMensal({
  eventos,
  recorrentesIniciais,
  categorias,
  meses,
  mesCorrente,
  timezone,
  podeEditar,
}: {
  eventos: EventoNaLista[]
  recorrentesIniciais: CustoRecorrenteVisivel[]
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

  const { data: recorrentes = recorrentesIniciais } = useQuery({
    queryKey: chaves.recorrentes(),
    queryFn: () =>
      buscar<CustoRecorrenteVisivel[]>('/api/recorrentes?incluirInativos=true'),
    initialData: recorrentesIniciais,
  })

  /** O resultado de cada evento no cenário que vale: realizado onde houve apuração. */
  const resultadoDoEvento = (evento: EventoNaLista) =>
    (evento.temRealizado ? evento.realizado : evento.orcado).resultado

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

  /**
   * A apuração de cada mês da janela.
   *
   * Calculada para todos os doze, não só para o selecionado: é o que alimenta o
   * gráfico, e custa uma passada por uma lista que já está em memória.
   */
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
            doMes.map(resultadoDoEvento),
            fixosDoMes.map((custo) => custo.valorCentavos),
          ),
        }
      }),
    [meses, eventosPorMes, recorrentes],
  )

  const atual = apuracoes.find((item) => item.chave === selecionado) ?? apuracoes.at(-1)

  const barras: BarraDoGrafico[] = apuracoes.map((item) => ({
    id: item.chave,
    rotulo: formatarMesCurto(item.ano, item.mes).split('/')[0] ?? '',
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
      if (contexto?.anterior) {
        clienteDeQuery.setQueryData(chaves.recorrentes(), contexto.anterior)
      }
      avisos.falhou('Não consegui salvar', mensagemDoErro(erro))
    },
  })

  const excluirCusto = useMutation({
    mutationFn: (id: string) => remover<{ excluido: boolean }>(`/api/recorrentes/${id}`),
    onMutate: async (id) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.recorrentes() })
      const anterior = clienteDeQuery.getQueryData<CustoRecorrenteVisivel[]>(chaves.recorrentes())
      clienteDeQuery.setQueryData<CustoRecorrenteVisivel[]>(chaves.recorrentes(), (lista) =>
        (lista ?? []).filter((custo) => custo.id !== id),
      )
      return { anterior }
    },
    onError: (erro, _id, contexto) => {
      if (contexto?.anterior) {
        clienteDeQuery.setQueryData(chaves.recorrentes(), contexto.anterior)
      }
      avisos.falhou('Não consegui excluir', mensagemDoErro(erro))
    },
  })

  if (!atual) return null

  return (
    <div className="mx-auto w-full max-w-rota">
      <CabecalhoDePagina
        titulo="Mensal"
        apoio="O que sobra para a produtora depois dos custos que não são de evento"
        acoes={
          podeEditar ? (
            <Botao
              variante="primario"
              onClick={() => {
                setEmEdicao(null)
                setFormularioAberto(true)
              }}
            >
              <IconeMais className="size-4" />
              Novo custo fixo
            </Botao>
          ) : null
        }
      />

      <BarraDeFiltros>
        <FiltroSimples
          rotulo="Mês"
          valor={selecionado}
          aoMudar={setSelecionado}
          opcoes={[...apuracoes]
            .reverse()
            .map((item) => ({ valor: item.chave, rotulo: formatarMesAno(item.ano, item.mes) }))}
        />
      </BarraDeFiltros>

      <section className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-10">
        <Resultado apuracao={atual.apuracao} />
        <GraficoDeBarras barras={barras} legenda="Resultado mensal, últimos doze meses" />
      </section>

      <section className="px-4 pb-6 sm:px-6">
        <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
          <header className="flex items-baseline justify-between gap-3 px-4 py-3">
            <h2 className="text-base font-semibold text-tinta">Custos fixos</h2>
            <span className="text-xs text-tinta3">
              {atual.fixos.length > 0
                ? `${plural(atual.fixos.length, 'ativo', 'ativos')} em ${formatarMesAno(atual.ano, atual.mes).replace(/ de \d{4}$/, '')}`
                : 'Nenhum vigente neste mês'}
            </span>
          </header>

          {recorrentes.length === 0 ? (
            <Vazio
              titulo="Nenhum custo fixo cadastrado"
              descricao="Aluguel, contador, assinatura de software: o que a produtora paga mesmo no mês sem festa."
              acao={
                podeEditar ? (
                  <Botao
                    variante="primario"
                    onClick={() => {
                      setEmEdicao(null)
                      setFormularioAberto(true)
                    }}
                  >
                    Cadastrar o primeiro
                  </Botao>
                ) : null
              }
            />
          ) : (
            <ul className="border-t border-linha">
              {recorrentes.map((custo) => (
                <LinhaDeRecorrente
                  key={custo.id}
                  custo={custo}
                  ano={atual.ano}
                  mes={atual.mes}
                  podeEditar={podeEditar}
                  aoEditar={() => {
                    setEmEdicao(custo)
                    setFormularioAberto(true)
                  }}
                  aoAlternarStatus={() =>
                    salvarStatus.mutate({ id: custo.id, ativo: !custo.ativo })
                  }
                  aoExcluir={() => excluirCusto.mutate(custo.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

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
    </div>
  )
}

/**
 * O resultado do mês, em três linhas que somam.
 *
 * A conta aparece inteira — festas, menos fixos, igual sobra — porque o valor
 * desta tela não é o número final: é a **diferença** entre o que as festas
 * deram e o que a produtora sobrou. Mostrar só o total esconderia justamente o
 * que o produtor veio ver.
 */
function Resultado({
  apuracao,
}: {
  apuracao: {
    resultadoDosEventos: number
    custosRecorrentes: number
    resultadoMensal: number
    quantidadeDeEventos: number
  }
}) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-tinta3">Resultado do mês</p>
      <Valor centavos={apuracao.resultadoMensal} className="cifra mt-1 block text-3xl" />

      <dl className="mt-5 max-w-md">
        <LinhaDaConta
          rotulo={
            apuracao.quantidadeDeEventos === 0
              ? 'Nenhum evento no mês'
              : plural(apuracao.quantidadeDeEventos, 'evento', 'eventos')
          }
          valor={apuracao.resultadoDosEventos}
        />
        <LinhaDaConta rotulo="Custos fixos" valor={-apuracao.custosRecorrentes} />
        <LinhaDaConta rotulo="Sobra" valor={apuracao.resultadoMensal} destacado />
      </dl>

      {apuracao.custosRecorrentes === 0 ? (
        <p className="mt-3 text-xs text-tinta3">
          Sem custo fixo vigente, este número é igual ao resultado das festas.
        </p>
      ) : null}
    </div>
  )
}

function LinhaDaConta({
  rotulo,
  valor,
  destacado = false,
}: {
  rotulo: string
  valor: number
  destacado?: boolean
}) {
  return (
    <div
      className={cn(
        'flex items-baseline justify-between gap-4 py-2',
        destacado ? 'mt-1 border-t border-linha pt-3' : 'border-b border-linha-sutil',
      )}
    >
      <dt className={cn('text-sm', destacado ? 'text-tinta' : 'text-tinta3')}>{rotulo}</dt>
      <dd>
        <Valor centavos={valor} destacado={destacado} className={destacado ? 'text-md' : 'text-sm'} />
      </dd>
    </div>
  )
}

function LinhaDeRecorrente({
  custo,
  ano,
  mes,
  podeEditar,
  aoEditar,
  aoAlternarStatus,
  aoExcluir,
}: {
  custo: CustoRecorrenteVisivel
  ano: number
  mes: number
  podeEditar: boolean
  aoEditar: () => void
  aoAlternarStatus: () => void
  aoExcluir: () => void
}) {
  const noMes = vigenteNoMes(custo, ano, mes)
  const vencimento = vencimentoNoMes(custo.diaVencimento, ano, mes)

  return (
    <li
      className={cn(
        'group grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2',
        'border-b border-linha-sutil px-4 py-3 last:border-0',
        'transition-colors duration-[var(--dur-1)] hover:bg-realce/50',
        // Fora da vigência do mês escolhido, a linha some do primeiro plano sem
        // sumir da lista: ela continua sendo cadastro, só não conta aqui.
        !noMes && 'opacity-55',
      )}
    >
      <div className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate text-sm text-tinta">{custo.descricao}</span>
          {!custo.ativo ? <Etiqueta tom="apagado">Inativo</Etiqueta> : null}
          {custo.ativo && !noMes ? <Etiqueta tom="apagado">Fora da vigência</Etiqueta> : null}
        </span>
        <span className="mt-0.5 block truncate text-xs text-tinta3">
          {custo.categoriaNome}
          <span aria-hidden className="mx-1.5 text-tinta3/50">
            ·
          </span>
          {descreverVigencia(custo.vigenciaInicio, custo.vigenciaFim)}
          {vencimento !== null ? (
            <>
              <span aria-hidden className="mx-1.5 text-tinta3/50">
                ·
              </span>
              Vence {formatarDataCurta(vencimento)}
            </>
          ) : null}
        </span>
      </div>

      <div className="flex items-center gap-2 justify-self-end">
        <Valor centavos={custo.valorCentavos} className="text-sm" />
        <Menu
          gatilho={
            <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${custo.descricao}`}>
              <IconeReticencias />
            </Botao>
          }
          itens={[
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
              motivo: 'excluir remove o custo de TODOS os meses; para tirar só dos próximos, defina o fim da vigência',
            },
          ]}
        />
      </div>
    </li>
  )
}

