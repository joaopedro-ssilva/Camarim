'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useMemo } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Percentual, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { IconeComparativo } from '@/components/ui/icones'
import { BarraDeVidro, ControleSegmentado, DivisorDeBarra } from '@/components/ui/segmentado'
import { BotaoDeDensidade, useDensidadeDaLeitura } from '@/components/grades/densidade'
import {
  dataISODeInstante,
  formatarDataCurta,
  primeiroDiaDoMes,
  ultimosMeses,
  type DataISO,
} from '@/lib/dates'
import { buscar } from '@/lib/http'
import { formatarValorCompacto, somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import { margem, ticketMedio } from '@/modules/relatorios/domain/calculos'
import { APURADO, PREVISTO } from '@/modules/relatorios/domain/cenario'
import type { EventoNaLista } from '@/modules/eventos/types'
import { usePreferencia } from '@/components/providers/preferencias'
import { BotaoMaisLinhas, useMaisLinhas } from '@/components/ui/mais-linhas'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'

/**
 * Comparativo entre eventos (seção 8 da especificação).
 *
 * A pergunta que esta tela responde não é "como foi o mês", que o Início já
 * responde — é **qual festa dá dinheiro**. Por isso a unidade da linha é o
 * evento, e não a data: o produtor compara a quinta com a sexta, o nome A com
 * o nome B, e decide qual repetir.
 *
 * Toda a tela é estado local sobre a lista já carregada pelo servidor. Período,
 * ordenação e sentido da ordenação não vão ao servidor, não viram URL e não
 * mostram indicador de carregamento — regra de aceite da seção 9.
 *
 * O cenário de cada linha segue a mesma convenção do Início e da lista de
 * eventos: vale o realizado onde houve apuração, o orçado no resto, e a linha
 * que ainda é orçamento diz isso em voz baixa ao lado do número. Misturar os
 * dois sem avisar seria a forma mais fácil de mentir nesta tela.
 */

type Coluna = 'nome' | 'data' | 'receita' | 'custo' | 'resultado' | 'margem' | 'pagantes' | 'ticket'
type Direcao = 'asc' | 'desc'
type Periodo = '6' | '12' | 'tudo'

/** Os atalhos de ordenação da barra de vidro; o cabeçalho da tabela ordena o resto. */
const ORDENACOES_RAPIDAS: ReadonlyArray<{ valor: Coluna; rotulo: string }> = [
  { valor: 'resultado', rotulo: 'Resultado' },
  { valor: 'margem', rotulo: 'Margem' },
  { valor: 'ticket', rotulo: 'Ticket médio' },
]

/**
 * Quantas barras o gráfico mostra.
 *
 * Acima disso o rótulo de cada barra fica ilegível e o gráfico vira textura. A
 * tabela continua mostrando tudo — quem quer o vigésimo evento lê a linha, não
 * a barra.
 */
const LIMITE_NO_GRAFICO = 14

/** Ordem que faz sentido ao clicar na coluna pela primeira vez. */
const DIRECAO_INICIAL: Record<Coluna, Direcao> = {
  nome: 'asc',
  data: 'desc',
  receita: 'desc',
  custo: 'desc',
  resultado: 'desc',
  margem: 'desc',
  pagantes: 'desc',
  ticket: 'desc',
}

/** O cenário que vale para o evento: realizado onde houve apuração. */
function valeAgora(evento: EventoNaLista) {
  return evento.temRealizado ? evento.realizado : evento.orcado
}

function valorDaColuna(evento: EventoNaLista, coluna: Coluna): number | string {
  const cenario = valeAgora(evento)
  switch (coluna) {
    case 'nome':
      return evento.nome.toLocaleLowerCase('pt-BR')
    case 'data':
      return evento.dataInicio.valueOf()
    case 'receita':
      return cenario.receitaBruta
    case 'custo':
      return cenario.custoTotal
    case 'resultado':
      return cenario.resultado
    case 'margem':
      // Sem receita não existe margem; mandar para o fim da ordenação
      // decrescente evita que um "—" apareça no topo do ranking.
      return cenario.receitaBruta === 0 ? Number.NEGATIVE_INFINITY : cenario.margemBps
    case 'pagantes':
      return evento.publicoPagante ?? 0
    case 'ticket':
      return evento.ticketMedioCentavos
  }
}

/**
 * Rótulo do eixo: dia/mês.
 *
 * Não o nome. Casa noturna repete a mesma festa toda semana, então "Sexta Baile
 * · edição 14" e "· edição 15" têm as primeiras palavras idênticas — abreviar o
 * nome produziria quatro rótulos escritos "Sexta". A data é o que de fato
 * distingue uma edição da outra, e cabe em cinco caracteres. O nome inteiro fica
 * no title da barra e na tabela logo abaixo.
 */
function rotuloDoEixo(instante: Date, timezone: string): string {
  const iso = dataISODeInstante(instante, timezone)
  return `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`
}

export function ComparativoDeEventos({
  inicial,
  timezone,
}: {
  inicial: EventoNaLista[]
  timezone: string
}) {
  // Período e ordem lembrados entre visitas (lib/preferencias.ts).
  const [periodo, setPeriodo] = usePreferencia<Periodo>('comparativo.periodo', '6', ['6', '12', 'tudo'])
  const [densidade, alternarDensidade] = useDensidadeDaLeitura()
  const [coluna, setColuna] = usePreferencia<Coluna>('comparativo.coluna', 'resultado', [
    'nome', 'data', 'receita', 'custo', 'resultado', 'margem', 'pagantes', 'ticket',
  ])
  const [direcao, setDirecao] = usePreferencia<Direcao>('comparativo.direcao', 'desc', ['asc', 'desc'])

  /*
   * Mesma chave de cache da lista de eventos, de propósito: as duas telas leem
   * exatamente o mesmo recurso, então ir e voltar entre elas é instantâneo e
   * revalida em segundo plano (seção 9).
   *
   * Por isso o cache guarda a lista COMPLETA e o filtro de agregação acontece
   * aqui embaixo. Guardar a lista já filtrada envenenaria a tela de eventos,
   * que precisa mostrar cancelado.
   */
  const { data: eventos = inicial } = useQuery({
    queryKey: chaves.eventos(),
    queryFn: async () =>
      (await buscar<EventoNaListaSerializado[]>('/api/eventos')).map(reidratarEvento),
    initialData: inicial,
  })

  // Cancelado e arquivado ficam fora de qualquer agregação (seção 7). A regra
  // mora no domain; aqui só se aplica.
  const comparaveis = useMemo(() => eventos.filter(entraNasAgregacoes), [eventos])

  function ordenarPor(proxima: Coluna) {
    if (proxima === coluna) {
      setDirecao(direcao === 'asc' ? 'desc' : 'asc')
      return
    }
    setColuna(proxima)
    setDirecao(DIRECAO_INICIAL[proxima])
  }

  const noPeriodo = useMemo(() => {
    if (periodo === 'tudo') return comparaveis
    const meses = ultimosMeses(Number(periodo), timezone)
    const primeiro = meses[0]
    if (!primeiro) return comparaveis
    const corte: DataISO = primeiroDiaDoMes(primeiro.ano, primeiro.mes)
    return comparaveis.filter((evento) => dataISODeInstante(evento.dataInicio, timezone) >= corte)
  }, [comparaveis, periodo, timezone])

  const visiveis = useMemo(() => {
    const sinal = direcao === 'asc' ? 1 : -1
    return [...noPeriodo].sort((a, b) => {
      const valorA = valorDaColuna(a, coluna)
      const valorB = valorDaColuna(b, coluna)
      if (typeof valorA === 'string' || typeof valorB === 'string') {
        return sinal * String(valorA).localeCompare(String(valorB), 'pt-BR')
      }
      // Empate cai para a data, para a ordem não dançar entre renderizações.
      if (valorA === valorB) return b.dataInicio.valueOf() - a.dataInicio.valueOf()
      return sinal * (valorA - valorB)
    })
  }, [noPeriodo, coluna, direcao])
  // Desenho em lotes; o total da tabela continua somando `visiveis` inteiro.
  const emLotes = useMaisLinhas(visiveis)
  /*
   * Abaixo de 64rem de conteúdo, margem, pagantes e ticket saem para o nome
   * caber. Quem precisa delas num notebook menor liga "Todas as colunas": elas
   * voltam e a tabela rola de lado. Lembrado entre visitas.
   */
  const [colunas, setColunas] = usePreferencia<'essenciais' | 'todas'>('comparativo.colunas', 'essenciais', [
    'essenciais',
    'todas',
  ])

  /**
   * Totais somados antes de dividir.
   *
   * A margem do conjunto sai de `Σ resultado / Σ receita`, e o ticket de
   * `Σ bilheteria / Σ pagantes` — nunca da média das margens nem da média dos
   * tickets. Média de razão não é a razão das somas, e o rodapé discordaria das
   * linhas logo acima dele. Mesmas funções puras que o servidor usa.
   */
  const total = useMemo(() => {
    const cenarios = visiveis.map(valeAgora)
    const receita = somarLista(cenarios.map((cenario) => cenario.receitaBruta))
    const custo = somarLista(cenarios.map((cenario) => cenario.custoTotal))
    const resultado = somarLista(cenarios.map((cenario) => cenario.resultado))
    const pagantes = visiveis.reduce((soma, evento) => soma + (evento.publicoPagante ?? 0), 0)
    const bilheteria = somarLista(
      visiveis.map((evento) => evento.receitaBilheteriaRealizadaCentavos),
    )
    return {
      receita,
      custo,
      resultado,
      pagantes,
      margemBps: margem(resultado, receita),
      ticketCentavos: ticketMedio(bilheteria, pagantes),
    }
  }, [visiveis])

  const barras: BarraDoGrafico[] = useMemo(
    () =>
      visiveis.slice(0, LIMITE_NO_GRAFICO).map((evento) => ({
        id: evento.id,
        rotulo: rotuloDoEixo(evento.dataInicio, timezone),
        valor: valeAgora(evento).resultado,
        serie: evento.temRealizado ? ('apurado' as const) : ('orcado' as const),
        titulo: `${evento.nome} — ${formatarDataCurta(evento.dataInicio, timezone)}: ${formatarValorCompacto(valeAgora(evento).resultado)}`,
      })),
    [visiveis, timezone],
  )

  const pico = Math.max(0, ...barras.map((barra) => barra.valor))

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Comparativo"
        apoio={
          visiveis.length > 0 ? (
            <>
              {plural(visiveis.length, 'evento comparado', 'eventos comparados')}
              {' · resultado somado de '}
              <Valor centavos={total.resultado} lucro className="font-semibold" />
            </>
          ) : null
        }
        acoes={
          <Botao variante="secundario" comoFilho>
            <Link href="/eventos">Ver lista de eventos</Link>
          </Botao>
        }
      />

      <BarraDeVidro className="flex-wrap self-start">
        <ControleSegmentado
          rotulo="Período"
          valor={periodo}
          aoMudar={setPeriodo}
          opcoes={[
            { valor: '6', rotulo: '6 meses' },
            { valor: '12', rotulo: '12 meses' },
            { valor: 'tudo', rotulo: 'Tudo' },
          ]}
        />
        <DivisorDeBarra />
        <span className="pl-2 pr-1 text-xs text-tinta3">Ordenar por</span>
        <ControleSegmentado
          rotulo="Ordenar por"
          valor={ORDENACOES_RAPIDAS.some((opcao) => opcao.valor === coluna) ? coluna : 'resultado'}
          aoMudar={(proxima) => {
            setColuna(proxima)
            setDirecao('desc')
          }}
          opcoes={ORDENACOES_RAPIDAS}
        />
        {/* Só entre 56 e 64rem de conteúdo: a tabela à vista, as colunas de apoio escondidas. */}
        <span className="hidden items-center @4xl:flex @5xl:hidden">
          <DivisorDeBarra />
          <label className="flex cursor-pointer items-center gap-2 px-2 text-xs text-tinta2">
            <input
              type="checkbox"
              checked={colunas === 'todas'}
              onChange={(evento) => setColunas(evento.target.checked ? 'todas' : 'essenciais')}
              className="size-4 accent-[var(--acento)]"
            />
            Todas as colunas
          </label>
        </span>
        {/* A tabela só aparece a partir de @4xl; abaixo, cartões. */}
        <span className="hidden items-center @4xl:flex">
          <DivisorDeBarra />
          <span className="pl-1">
            <BotaoDeDensidade densidade={densidade} alternar={alternarDensidade} />
          </span>
        </span>
      </BarraDeVidro>

      {visiveis.length === 0 ? (
        <section className="solido rounded-[var(--raio-grande)]">
          <Vazio
            icone={<IconeComparativo />}
            titulo={
              comparaveis.length === 0 ? 'Nada para comparar ainda' : 'Nenhum evento neste período'
            }
            descricao={
              comparaveis.length === 0
                ? 'O comparativo ganha sentido a partir da segunda festa. Crie uma e duplique-a na semana seguinte.'
                : 'Abra o período para alcançar festas mais antigas.'
            }
            acao={
              comparaveis.length === 0 ? (
                <Botao variante="secundario" comoFilho>
                  <Link href="/eventos">Ir para eventos</Link>
                </Botao>
              ) : null
            }
          />
        </section>
      ) : (
        <>
          <Vidro className="flex flex-col gap-4 px-6.5 pb-4.5 pt-5.5">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <span className="rotulo !text-tinta2">
                {visiveis.length > LIMITE_NO_GRAFICO
                  ? `Resultado por evento · os ${LIMITE_NO_GRAFICO} primeiros`
                  : 'Resultado por evento'}
              </span>
              <span className="flex flex-wrap items-center gap-4.5 text-xs text-tinta2">
                <Legenda cor="bg-acento">{APURADO}</Legenda>
                <Legenda cor="bg-[#8b5cff]">{PREVISTO}</Legenda>
                <Legenda cor="bg-[#ff4d6d]">Prejuízo</Legenda>
                {pico > 0 ? (
                  <span className="num border-l border-white/10 pl-4 text-2xs text-tinta3">
                    pico {formatarValorCompacto(pico)}
                  </span>
                ) : null}
              </span>
            </div>
            <GraficoDeBarras
              barras={barras}
              altura={130}
              tom="series"
              mostrarValores
              semLegenda
              legenda="Resultado por evento"
            />
          </Vidro>

          <section>
            <div className="solido overflow-hidden rounded-[var(--raio-grande)]">
              {/* Celular: lista empilhada. Rolagem lateral esconderia justamente
                  a coluna de resultado, que é o motivo da tela existir. */}
              <ul className="@4xl:hidden">
                {emLotes.visiveis.map((evento) => (
                  <CartaoComparado key={evento.id} evento={evento} timezone={timezone} />
                ))}
              </ul>

              {/*
                Rolagem lateral só da tabela.

                O painel de fora é `overflow-hidden` por causa do raio, e sem um
                contêiner próprio aqui a nona coluna (ticket médio) era CORTADA,
                não rolada: sumia sem deixar pista de que existia. Já era assim em
                desktop estreito; ficou visível a 1440 quando a interface passou a
                110%. A regra da seção 8 pede exatamente isto — tabela larga mora
                no seu próprio `overflow-x: auto`, e só ela.

                O cabeçalho desta tabela não é `sticky`, então o contexto de
                rolagem novo não custa nada (o alerta da seção 8 vale para a
                `.grade-densa`).
              */}
              <div className="rolagem-lateral hidden overflow-x-auto @4xl:block">
                <table
                  data-colunas={colunas}
                  data-densidade={densidade}
                  className="tabela-leitura w-full data-[colunas=todas]:min-w-[62rem] [&_thead_th]:!border-t-0 [&_thead_th]:!p-0"
                >
                  <thead>
                    <tr>
                      <Cabecalho
                        coluna="nome"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        className="w-full"
                      >
                        Evento
                      </Cabecalho>
                      <Cabecalho
                        coluna="data"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                      >
                        Data
                      </Cabecalho>
                      <Cabecalho
                        coluna="receita"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                      >
                        Receita
                      </Cabecalho>
                      <Cabecalho
                        coluna="custo"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                      >
                        Custo
                      </Cabecalho>
                      <Cabecalho
                        coluna="resultado"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                      >
                        Resultado
                      </Cabecalho>
                      <Cabecalho
                        coluna="margem"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                        className="w-px coluna-secundaria hidden @5xl:table-cell"
                      >
                        Margem
                      </Cabecalho>
                      <Cabecalho
                        coluna="pagantes"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                        className="w-px coluna-secundaria hidden @5xl:table-cell"
                      >
                        Pagantes
                      </Cabecalho>
                      <Cabecalho
                        coluna="ticket"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                        className="w-px coluna-secundaria hidden @5xl:table-cell"
                      >
                        Ticket médio
                      </Cabecalho>
                    </tr>
                  </thead>

                  <tbody>
                    {emLotes.visiveis.map((evento) => (
                      <LinhaComparada key={evento.id} evento={evento} timezone={timezone} />
                    ))}
                  </tbody>

                  <tfoot>
                    <tr className="border-t border-linha bg-afundado text-sm">
                      <th className="px-6 py-3.5 text-left text-xs font-semibold text-tinta2">
                        Total · {plural(visiveis.length, 'evento', 'eventos')}
                      </th>
                      <td />
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Valor centavos={total.receita} semSimbolo className="text-sm font-medium" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Valor centavos={total.custo} semSimbolo className="text-sm font-medium" />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Valor
                          centavos={total.resultado}
                          lucro
                          destacado
                          semSimbolo
                          className="text-md"
                        />
                      </td>
                      <td className="coluna-secundaria hidden @5xl:table-cell whitespace-nowrap px-4 py-3.5 text-right text-sm font-medium">
                        {total.receita === 0 ? '—' : <Percentual bps={total.margemBps} lucro />}
                      </td>
                      <td className="coluna-secundaria hidden @5xl:table-cell num whitespace-nowrap px-4 py-3.5 text-right text-sm font-medium">
                        {total.pagantes > 0 ? total.pagantes.toLocaleString('pt-BR') : '—'}
                      </td>
                      <td className="coluna-secundaria hidden @5xl:table-cell whitespace-nowrap px-6 py-3.5 text-right">
                        {total.ticketCentavos > 0 ? (
                          <Valor
                            centavos={total.ticketCentavos}
                            semSimbolo
                            className="text-sm font-medium"
                          />
                        ) : (
                          <span className="text-sm text-tinta3">—</span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <BotaoMaisLinhas restantes={emLotes.restantes} aoClicar={emLotes.mostrarMais} />
            </div>
          </section>
        </>
      )}
    </Rota>
  )
}

function Legenda({ cor, children }: { cor: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2 rounded-[3px]', cor)} />
      {children}
    </span>
  )
}

/**
 * Cabeçalho de coluna ordenável.
 *
 * É um `<button>` de verdade dentro do `<th>`: ordenar por teclado é navegação
 * básica em tabela, e `onClick` numa célula não chega pelo Tab. O
 * `aria-sort` diz ao leitor de tela o que o seta indica visualmente.
 *
 * A seta só aparece na coluna ativa. Marcar todas as colunas com um par de
 * setinhas apagadas enche a linha de ruído para informar o óbvio — que a
 * tabela é ordenável.
 */
function Cabecalho({
  coluna,
  atual,
  direcao,
  aoOrdenar,
  children,
  alinhamento = 'esquerda',
  className,
}: {
  coluna: Coluna
  atual: Coluna
  direcao: Direcao
  aoOrdenar: (coluna: Coluna) => void
  children: string
  alinhamento?: 'esquerda' | 'direita'
  className?: string
}) {
  const ativa = coluna === atual

  return (
    <th
      scope="col"
      aria-sort={ativa ? (direcao === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={cn('whitespace-nowrap font-medium', className ?? 'w-px')}
    >
      <button
        type="button"
        onClick={() => aoOrdenar(coluna)}
        className={cn(
          'flex w-full items-center gap-1 px-4 py-3.5 font-semibold uppercase tracking-[0.14em]',
          'transition-colors duration-[var(--dur-1)] hover:text-tinta2',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foco',
          alinhamento === 'direita' ? 'justify-end' : 'justify-start',
          coluna === 'nome' && 'pl-6',
          ativa && 'text-tinta',
        )}
      >
        {alinhamento === 'direita' ? (
          <>
            <Seta visivel={ativa} direcao={direcao} />
            {children}
          </>
        ) : (
          <>
            {children}
            <Seta visivel={ativa} direcao={direcao} />
          </>
        )}
      </button>
    </th>
  )
}

function Seta({ visivel, direcao }: { visivel: boolean; direcao: Direcao }) {
  if (!visivel) return null
  return (
    <span aria-hidden className="text-tinta">
      {direcao === 'asc' ? '↑' : '↓'}
    </span>
  )
}

function LinhaComparada({ evento, timezone }: { evento: EventoNaLista; timezone: string }) {
  const cenario = valeAgora(evento)
  const apurado = evento.temRealizado
  const negativo = cenario.resultado < 0

  return (
    <tr className="group">
      <td className="max-w-0 !pl-6">
        <Link
          href={`/eventos/${evento.id}`}
          className="flex min-w-0 items-center gap-3 rounded-[var(--raio)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
        >
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} />
          <span className="min-w-0">
            <span
              title={evento.nome}
              className="block truncate text-base font-medium text-tinta-forte group-hover:underline"
            >
              {evento.nome}
            </span>
            <span className="mt-1 flex min-w-0 items-center gap-2">
              {evento.localNome ? (
                <span className="truncate text-xs text-tinta3">{evento.localNome}</span>
              ) : null}
              <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                {ROTULO_STATUS[evento.status]}
              </Etiqueta>
            </span>
          </span>
        </Link>
      </td>
      <td className="num whitespace-nowrap text-sm text-tinta">
        {formatarDataCurta(evento.dataInicio, timezone)}
      </td>
      <td className="whitespace-nowrap text-right">
        <Valor centavos={cenario.receitaBruta} semSimbolo className="text-sm font-medium" />
      </td>
      <td className="whitespace-nowrap text-right">
        <Valor centavos={cenario.custoTotal} semSimbolo className="text-sm font-medium" />
      </td>
      <td
        className={cn(
          'whitespace-nowrap text-right',
          negativo ? 'veu-negativo' : apurado ? 'veu-apurado' : 'veu-previsto',
        )}
      >
        <Valor
          centavos={cenario.resultado}
          lucro={apurado}
          previsto={!apurado}
          semSimbolo
          className="block text-md font-semibold"
        />
        {!apurado ? <span className="block text-2xs text-tinta3">previsto</span> : null}
      </td>
      <td className="coluna-secundaria hidden @5xl:table-cell whitespace-nowrap text-right text-sm font-semibold">
        {cenario.receitaBruta === 0 ? (
          <span className="text-tinta3">—</span>
        ) : (
          <Percentual bps={cenario.margemBps} lucro={apurado} previsto={!apurado} />
        )}
      </td>
      <td className="coluna-secundaria hidden @5xl:table-cell num whitespace-nowrap text-right text-sm font-medium">
        {evento.publicoPagante ? (
          evento.publicoPagante.toLocaleString('pt-BR')
        ) : (
          <span className="text-tinta3">—</span>
        )}
      </td>
      <td className="coluna-secundaria hidden @5xl:table-cell whitespace-nowrap !pr-6 text-right">
        {evento.ticketMedioCentavos > 0 ? (
          <Valor centavos={evento.ticketMedioCentavos} semSimbolo className="text-sm font-medium" />
        ) : (
          <span className="text-sm text-tinta3">—</span>
        )}
      </td>
    </tr>
  )
}

function CartaoComparado({ evento, timezone }: { evento: EventoNaLista; timezone: string }) {
  const cenario = valeAgora(evento)

  return (
    <li className="desenho-sob-demanda-linha border-b border-linha-sutil last:border-0">
      <Link
        href={`/eventos/${evento.id}`}
        className="block px-5 py-4 transition-colors duration-[var(--dur-1)] active:bg-realce"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-tinta">{evento.nome}</span>
            <span className="num mt-0.5 block text-xs text-tinta3">
              {formatarDataCurta(evento.dataInicio, timezone)}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <Valor centavos={cenario.resultado} destacado lucro={evento.temRealizado} previsto={!evento.temRealizado} className="text-md" />
            {!evento.temRealizado ? (
              <span className="block text-2xs text-tinta3">previsto</span>
            ) : null}
          </span>
        </div>

        <dl className="mt-2 grid grid-cols-3 gap-2 text-2xs">
          <Medida rotulo="Margem">
            {cenario.receitaBruta === 0 ? <span className="text-tinta3">—</span> : <Percentual bps={cenario.margemBps} lucro={evento.temRealizado} previsto={!evento.temRealizado} />}
          </Medida>
          <Medida rotulo="Pagantes">
            <span className="num text-tinta2">
              {evento.publicoPagante ? evento.publicoPagante.toLocaleString('pt-BR') : '—'}
            </span>
          </Medida>
          <Medida rotulo="Ticket">
            {evento.ticketMedioCentavos > 0 ? (
              <Valor
                centavos={evento.ticketMedioCentavos}
                semSimbolo
                className="text-xs text-tinta2"
              />
            ) : (
              <span className="text-tinta3">—</span>
            )}
          </Medida>
        </dl>
      </Link>
    </li>
  )
}

function Medida({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-tinta3">{rotulo}</dt>
      <dd className="mt-0.5 text-xs">{children}</dd>
    </div>
  )
}
