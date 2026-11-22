'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { LinhaEmAberto, type ContaNaLinha, type Pagamento } from '@/components/contas/linha-de-conta'
import { useContasFixas } from '@/components/contas/usar-contas-fixas'
import { usePendencias } from '@/components/contas/usar-pendencias'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import { BotaoMaisLinhas, useMaisLinhas } from '@/components/ui/mais-linhas'
import { IconeAlerta, IconeConfere, IconeRecibo } from '@/components/ui/icones'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { BarraDeVidro, ControleSegmentado } from '@/components/ui/segmentado'
import { FiltroSimples } from '@/components/ui/selecao'
import { distanciaEmDias, formatarDataCurta, formatarMesAno } from '@/lib/dates'
import { somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { usePreferencia } from '@/components/providers/preferencias'
import type { PendenciaVisivel } from '@/modules/custos/types'
import type { ContaFixaVisivel } from '@/modules/recorrentes/types'

type Janela = 'vencidas' | 'semana' | 'todas'

/** Quantos dias "esta semana" abrange. Sete, contados de hoje. */
const DIAS_DA_SEMANA = 7

/** O valor do filtro "Festa" que junta os custos que não são de festa nenhuma. */
const GRUPO_FIXOS = 'fixos'

/**
 * Uma linha da fila: conta de festa ou mês de custo fixo. O que a fila ordena,
 * filtra e soma é igual nas duas, e fica por fora; `origem` diz quem paga como.
 */
type LinhaDaFila = {
  chave: string
  dataVencimento: string | null
  valorEmAberto: number
  categoriaId: string
  categoriaNome: string
  /** eventoId, ou `GRUPO_FIXOS`. */
  grupo: string
  conta: ContaNaLinha
} & (
  | { origem: 'evento'; pendencia: PendenciaVisivel }
  | { origem: 'fixo'; fixa: ContaFixaVisivel }
)

function nomeDoMes(competencia: string): string {
  return formatarMesAno(Number(competencia.slice(0, 4)), Number(competencia.slice(5, 7))).replace(
    / de \d{4}$/,
    '',
  )
}

function linhaDePendencia(pendencia: PendenciaVisivel): LinhaDaFila {
  return {
    origem: 'evento',
    pendencia,
    chave: pendencia.id,
    dataVencimento: pendencia.dataVencimento,
    valorEmAberto: pendencia.valorEmAbertoCentavos,
    categoriaId: pendencia.categoriaId,
    categoriaNome: pendencia.categoriaNome,
    grupo: pendencia.eventoId,
    conta: pendencia,
  }
}

function linhaDeFixa(fixa: ContaFixaVisivel): LinhaDaFila {
  return {
    origem: 'fixo',
    fixa,
    chave: fixa.chave,
    dataVencimento: fixa.dataVencimento,
    valorEmAberto: fixa.emAbertoCentavos,
    categoriaId: fixa.categoriaId,
    categoriaNome: fixa.categoriaNome,
    grupo: GRUPO_FIXOS,
    conta: {
      descricao: `${fixa.descricao} de ${nomeDoMes(fixa.competencia)}`,
      tipoValor: 'fixo',
      percentualBps: 0,
      valorPagoCentavos: fixa.pagoCentavos > 0 ? fixa.pagoCentavos : null,
      categoriaNome: fixa.categoriaNome,
      categoriaCor: fixa.categoriaCor,
      pessoaNome: null,
      dataVencimento: fixa.dataVencimento,
      formaPagamento: fixa.pagamentos.at(-1)?.forma ?? null,
      pagamentos: fixa.pagamentos,
    },
  }
}

/** Por vencimento; sem data vai para o fim, e empate mantém a ordem de chegada. */
function porData(a: LinhaDaFila, b: LinhaDaFila): number {
  if (a.dataVencimento === b.dataVencimento) return 0
  if (!a.dataVencimento) return 1
  if (!b.dataVencimento) return -1
  return a.dataVencimento < b.dataVencimento ? -1 : 1
}

/**
 * A fila de pagamento da organização inteira.
 *
 * Por que esta tela existe: contas a pagar era só uma ABA DENTRO de um evento.
 * Quem faz seis festas no mês tinha de abrir seis eventos para descobrir o que
 * vence quinta — e a pergunta "o que eu tenho que pagar esta semana" não é uma
 * pergunta sobre um evento, é sobre a produtora. Por isso o aluguel entra aqui,
 * na mesma ordem do cachê.
 *
 * **A ordem é o vencimento, e isso não é preferência.** Fila de pagamento
 * ordenada por qualquer outra coisa deixa de ser fila. Por isso aqui não há
 * pasta por categoria, que existe nas grades de custo e receita: agrupar por
 * categoria trocaria a urgência pela ordem alfabética dos grupos. A categoria
 * e o evento entram como FILTRO, que responde "quanto devo para Atração?" sem
 * desmanchar a ordem.
 *
 * Diferença honesta em relação à aba do evento: **custo percentual aparece com
 * zero em aberto.** O valor dele depende da receita do evento a que pertence, e
 * esta tela atravessa eventos — carregar a receita de todos para resolver uma
 * minoria das linhas custaria a tela inteira. A aba do evento, que tem a
 * receita à mão, mostra o número certo. O rodapé diz isso quando há alguma.
 */
export function FilaDePagamento({
  inicial,
  fixasIniciais,
  hoje,
  podeEditar,
  podePagarFixos,
  alternador,
}: {
  inicial: PendenciaVisivel[]
  fixasIniciais: ContaFixaVisivel[]
  /** Dia civil no fuso da organização. Nunca `new Date()` no cliente. */
  hoje: string
  podeEditar: boolean
  /** Custo fixo é da produtora: `editar_dados`, que o membro restrito não tem. */
  podePagarFixos: boolean
  /** O "A pagar / A receber" do topo, quando a tela tem os dois lados. */
  alternador?: React.ReactNode
}) {
  const { contas: pendencias, marcar, registrarPagamento, removerPagamento } = usePendencias(inicial)
  const fixas = useContasFixas(fixasIniciais)
  const [janela, setJanela] = usePreferencia<Janela>('contas.janela', 'todas', ['vencidas', 'semana', 'todas'])
  const [doEvento, setDoEvento] = useState('todos')
  const [daCategoria, setDaCategoria] = useState('todas')
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set())
  const [pagando, setPagando] = useState<string | null>(null)

  const contas = useMemo(
    () => [...pendencias.map(linhaDePendencia), ...fixas.contas.map(linhaDeFixa)].sort(porData),
    [pendencias, fixas.contas],
  )

  const limiteDaSemana = useMemo(() => emDias(hoje, DIAS_DA_SEMANA), [hoje])

  const vencidas = contas.filter((conta) => estaVencida(conta, hoje))

  /** Festas que de fato têm conta em aberto. */
  const eventos = useMemo(() => {
    const mapa = new Map<string, { nome: string; contas: number }>()
    for (const linha of contas) {
      if (linha.origem !== 'evento') continue
      const atual = mapa.get(linha.grupo)
      if (atual) atual.contas += 1
      else mapa.set(linha.grupo, { nome: linha.pendencia.eventoNome, contas: 1 })
    }
    return [...mapa.entries()].sort((a, b) => a[1].nome.localeCompare(b[1].nome, 'pt-BR'))
  }, [contas])
  const totalDeFixas = fixas.contas.length

  const categorias = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const conta of contas) mapa.set(conta.categoriaId, conta.categoriaNome)
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [contas])

  const visiveis = useMemo(
    () =>
      contas.filter((conta) => {
        if (doEvento !== 'todos' && conta.grupo !== doEvento) return false
        if (daCategoria !== 'todas' && conta.categoriaId !== daCategoria) return false
        if (janela === 'vencidas') return estaVencida(conta, hoje)
        if (janela === 'semana') {
          if (!conta.dataVencimento) return false
          return conta.dataVencimento <= limiteDaSemana
        }
        return true
      }),
    [contas, doEvento, daCategoria, janela, hoje, limiteDaSemana],
  )

  /** Grupos por data de vencimento, na ordem da fila. */
  const porVencimento = useMemo(() => {
    const grupos: Array<{ data: string | null; itens: LinhaDaFila[] }> = []
    for (const conta of visiveis) {
      const ultimo = grupos.at(-1)
      if (ultimo && ultimo.data === conta.dataVencimento) ultimo.itens.push(conta)
      else grupos.push({ data: conta.dataVencimento, itens: [conta] })
    }
    return grupos
  }, [visiveis])

  /*
   * Desenho em lotes de 120 (ui/mais-linhas.tsx). Os grupos, as contagens e as
   * somas continuam sobre a fila INTEIRA; só as linhas desenhadas são cortadas,
   * e o grupo que ficou pela metade mostra o total dele mesmo assim.
   */
  const emLotes = useMaisLinhas(visiveis)
  const desenhadas = useMemo(() => new Set(emLotes.visiveis.map((conta) => conta.chave)), [emLotes.visiveis])

  const totalVisivel = somarLista(visiveis.map((conta) => conta.valorEmAberto))
  const selecionadasValidas = visiveis.filter((conta) => selecionadas.has(conta.chave))
  const totalSelecionado = somarLista(selecionadasValidas.map((conta) => conta.valorEmAberto))
  const percentuaisVisiveis = visiveis.filter((conta) => conta.conta.tipoValor === 'percentual').length

  function alternarSelecao(chave: string) {
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(chave)) proximas.delete(chave)
      else proximas.add(chave)
      return proximas
    })
  }

  function pagarFixa(fixa: ContaFixaVisivel, pagamento: Pagamento) {
    fixas.pagar.mutate({
      custoId: fixa.custoRecorrenteId,
      emAberto: fixa.emAbertoCentavos,
      entrada: {
        dispensar: false,
        competencia: fixa.competencia,
        valorCentavos: pagamento.valorCentavos,
        dataPagamento: pagamento.dataPagamento,
        formaPagamento: pagamento.formaPagamento,
        quitar: pagamento.quitar,
      },
    })
  }

  function pagarSelecionadas() {
    for (const linha of selecionadasValidas) {
      if (linha.origem === 'evento') {
        marcar.mutate({ id: linha.pendencia.id, mudanca: { statusPagamento: 'pago' } })
      } else if (podePagarFixos && linha.valorEmAberto > 0) {
        pagarFixa(linha.fixa, {
          valorCentavos: linha.valorEmAberto,
          dataPagamento: hoje,
          formaPagamento: null,
          comprovanteNome: null,
          quitar: true,
        })
      }
    }
    setSelecionadas(new Set())
  }

  const apoio =
    contas.length === 0
      ? 'Nada em aberto.'
      : eventos.length === 0
        ? `${plural(contas.length, 'custo fixo em aberto', 'custos fixos em aberto')}.`
        : `${plural(contas.length, 'conta em aberto', 'contas em aberto')} em ${plural(
            eventos.length,
            'festa',
            'festas',
          )}${totalDeFixas > 0 ? ` e ${plural(totalDeFixas, 'custo fixo', 'custos fixos')}` : ''}.`

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Contas a pagar"
        apoio={apoio}
        acoes={
          <Vidro className="flex items-center gap-6 px-5 py-3">
            <span className="flex flex-col gap-0.5">
              <span className="rotulo !text-2xs">Em aberto</span>
              <Valor
                centavos={somarLista(contas.map((conta) => conta.valorEmAberto))}
                className="cifra text-lg text-atencao"
              />
            </span>
            <span aria-hidden className="h-8 w-px bg-linha" />
            <span className="flex flex-col gap-0.5">
              <span className="rotulo !text-2xs">Vencidas</span>
              <span
                className={cn(
                  'cifra text-lg',
                  vencidas.length > 0 ? 'text-critico' : 'text-tinta2',
                )}
              >
                {vencidas.length}
              </span>
            </span>
          </Vidro>
        }
      />

      {alternador}

      {/*
        Aviso AGREGADO, não um por linha: sete contas vencidas produziriam sete
        faixas e nenhuma seria lida. Ver CLAUDE.md, FaixaDeAviso.
      */}
      {vencidas.length > 0 && janela !== 'vencidas' ? (
        <FaixaDeAviso tom="critico" icone={<IconeAlerta />}>
          <span>
            {plural(vencidas.length, 'conta venceu', 'contas venceram')} e{' '}
            {vencidas.length === 1 ? 'segue' : 'seguem'} em aberto, no total de{' '}
            <Valor
              centavos={somarLista(vencidas.map((conta) => conta.valorEmAberto))}
              className="font-semibold"
            />
            .{' '}
            <button
              type="button"
              onClick={() => setJanela('vencidas')}
              className="font-semibold underline decoration-dotted underline-offset-2"
            >
              Ver só essas
            </button>
          </span>
        </FaixaDeAviso>
      ) : null}

      <BarraDeVidro className="flex-wrap self-start">
        <ControleSegmentado
          rotulo="Prazo"
          tamanho="sm"
          valor={janela}
          aoMudar={setJanela}
          opcoes={[
            { valor: 'todas', rotulo: `Todas · ${contas.length}` },
            { valor: 'semana', rotulo: 'Próximos 7 dias' },
            { valor: 'vencidas', rotulo: `Vencidas · ${vencidas.length}` },
          ]}
        />
        {eventos.length + (totalDeFixas > 0 ? 1 : 0) > 1 ? (
          <FiltroSimples
            rotulo="Festa"
            valor={doEvento}
            aoMudar={setDoEvento}
            className="w-56"
            opcoes={[
              { valor: 'todos', rotulo: 'Todas as contas' },
              ...(totalDeFixas > 0
                ? [{ valor: GRUPO_FIXOS, rotulo: `Custos fixos · ${totalDeFixas}` }]
                : []),
              ...eventos.map(([id, dados]) => ({
                valor: id,
                rotulo: `${dados.nome} · ${dados.contas}`,
              })),
            ]}
          />
        ) : null}
        {categorias.length > 1 ? (
          <FiltroSimples
            rotulo="Categoria"
            valor={daCategoria}
            aoMudar={setDaCategoria}
            className="w-52"
            opcoes={[
              { valor: 'todas', rotulo: 'Todas as categorias' },
              ...categorias.map(([id, nome]) => ({ valor: id, rotulo: nome })),
            ]}
          />
        ) : null}

        <span className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="flex flex-col items-end gap-0.5">
            <span className="text-2xs text-tinta3">
              {visiveis.length === contas.length ? 'Total' : 'Com estes filtros'}
            </span>
            <Valor centavos={totalVisivel} className="text-sm font-semibold text-tinta-forte" />
          </span>
          {selecionadasValidas.length > 0 ? (
            <>
              <span aria-hidden className="hidden h-8 w-px bg-linha sm:block" />
              <span className="flex flex-col items-end gap-0.5">
                <span className="text-2xs text-tinta3">Selecionadas</span>
                <span className="text-sm font-semibold text-tinta-forte">
                  {selecionadasValidas.length} · <Valor centavos={totalSelecionado} />
                </span>
              </span>
              <Botao
                variante="secundario"
                tamanho="sm"
                disabled={!podeEditar}
                onClick={pagarSelecionadas}
              >
                Pagar selecionadas
              </Botao>
            </>
          ) : null}
        </span>
      </BarraDeVidro>

      <section className="solido rounded-[var(--raio-grande)]">
        {visiveis.length === 0 ? (
          <Vazio
            icone={contas.length === 0 ? <IconeConfere /> : <IconeRecibo />}
            titulo={contas.length === 0 ? 'Nada a pagar' : 'Nada com estes filtros'}
            descricao={
              contas.length === 0
                ? 'Toda conta lançada está paga. O que entrar com data de vencimento aparece aqui, na ordem de quem vence primeiro.'
                : 'Afrouxe o prazo, a festa ou a categoria para ver as outras contas.'
            }
          />
        ) : (
          porVencimento.map((grupo, indice) => {
            const vencido = grupo.data !== null && grupo.data < hoje
            const itensDesenhados = grupo.itens.filter((conta) => desenhadas.has(conta.chave))
            if (itensDesenhados.length === 0) return null
            return (
              <div key={`${grupo.data ?? 'sem-data'}-${indice}`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha-sutil bg-white/[0.02] px-5 py-3">
                  <span className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-tinta-forte">
                      {grupo.data
                        ? `${vencido ? 'Venceram' : 'Vencem'} ${formatarDataCurta(grupo.data)}`
                        : 'Sem vencimento'}
                    </span>
                    {grupo.data ? (
                      <Etiqueta tom={vencido ? 'negativo' : 'atencao'} comPonto>
                        {distanciaEmDias(grupo.data, hoje)}
                      </Etiqueta>
                    ) : null}
                  </span>
                  <span className="text-xs text-tinta3">
                    {plural(grupo.itens.length, 'conta', 'contas')} ·{' '}
                    <Valor
                      centavos={somarLista(grupo.itens.map((conta) => conta.valorEmAberto))}
                      className="font-semibold text-tinta-forte"
                    />
                  </span>
                </div>
                <ul>
                  {itensDesenhados.map((linha) => (
                    <LinhaEmAberto
                      key={linha.chave}
                      custo={linha.conta}
                      valor={linha.valorEmAberto}
                      hoje={hoje}
                      podeEditar={linha.origem === 'fixo' ? podePagarFixos : podeEditar}
                      selecionada={selecionadas.has(linha.chave)}
                      aoSelecionar={() => alternarSelecao(linha.chave)}
                      aberta={pagando === linha.chave}
                      aoAbrir={() => setPagando(pagando === linha.chave ? null : linha.chave)}
                      aoConfirmar={(pagamento) => {
                        if (linha.origem === 'evento') {
                          registrarPagamento.mutate({ id: linha.pendencia.id, pagamento })
                        } else {
                          pagarFixa(linha.fixa, pagamento)
                        }
                        setPagando(null)
                      }}
                      aoRemoverPagamento={(pagamentoId) => {
                        if (linha.origem === 'evento') {
                          removerPagamento.mutate({ contaId: linha.pendencia.id, pagamentoId })
                        } else {
                          fixas.removerPagamento.mutate({ contaChave: linha.chave, pagamentoId })
                        }
                      }}
                      {...(linha.origem === 'fixo' && linha.fixa.pagoCentavos === 0
                        ? {
                            aoDispensar: () => {
                              fixas.pagar.mutate({
                                custoId: linha.fixa.custoRecorrenteId,
                                emAberto: linha.fixa.emAbertoCentavos,
                                entrada: { dispensar: true, competencia: linha.fixa.competencia },
                              })
                              setPagando(null)
                            },
                          }
                        : {})}
                      evento={
                        linha.origem === 'evento' ? (
                          <Link
                            href={`/eventos/${linha.pendencia.eventoId}`}
                            className="inline-flex items-center gap-1.5 text-tinta2 hover:text-tinta"
                          >
                            <span aria-hidden>·</span>
                            <EmblemaDeEvento
                              nome={linha.pendencia.eventoNome}
                              cor={linha.pendencia.eventoCor}
                              tamanho="mini"
                            />
                            {linha.pendencia.eventoNome}
                          </Link>
                        ) : (
                          <Link href="/mensal" className="text-tinta2 hover:text-tinta">
                            · Custo fixo
                          </Link>
                        )
                      }
                    />
                  ))}
                </ul>
              </div>
            )
          })
        )}
        <BotaoMaisLinhas restantes={emLotes.restantes} aoClicar={emLotes.mostrarMais} />

        {percentuaisVisiveis > 0 ? (
          <p className="border-t border-linha-sutil px-5 py-4 text-xs leading-relaxed text-tinta3">
            {plural(percentuaisVisiveis, 'conta é percentual', 'contas são percentuais')} da receita
            e {percentuaisVisiveis === 1 ? 'aparece' : 'aparecem'} sem valor aqui: ele depende da
            receita da festa, e esta tela atravessa festas. O número exato está na aba Contas a
            pagar do evento.
          </p>
        ) : null}
      </section>
    </Rota>
  )
}

/** Vencida = tem data e a data já passou no fuso da organização. */
function estaVencida(conta: LinhaDaFila, hoje: string): boolean {
  return conta.dataVencimento !== null && conta.dataVencimento < hoje
}

/**
 * Dia civil N dias depois de `dia`, em `'AAAA-MM-DD'`.
 *
 * `Date.UTC` de propósito: a conta é entre dias civis, não entre instantes, e
 * meia-noite UTC não cruza fuso nem horário de verão. Ver lib/dates.ts.
 */
function emDias(dia: string, dias: number): string {
  const [ano, mes, data] = dia.split('-').map(Number)
  const quando = new Date(Date.UTC(ano ?? 1970, (mes ?? 1) - 1, (data ?? 1) + dias))
  return quando.toISOString().slice(0, 10)
}
