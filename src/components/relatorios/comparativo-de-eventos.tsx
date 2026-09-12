'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { BarraDeFiltros, CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { FiltroSimples } from '@/components/ui/selecao'
import {
  dataISODeInstante,
  formatarDataCurta,
  primeiroDiaDoMes,
  ultimosMeses,
  type DataISO,
} from '@/lib/dates'
import { buscar } from '@/lib/http'
import { formatarPercentual, formatarValorCompacto, somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import { margem, ticketMedio } from '@/modules/relatorios/domain/calculos'
import type { EventoNaLista } from '@/modules/eventos/types'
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
type Periodo = '3' | '6' | '12' | 'tudo'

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
      // Sem receita líquida não existe margem; mandar para o fim da ordenação
      // decrescente evita que um "—" apareça no topo do ranking.
      return cenario.receitaLiquida === 0 ? Number.NEGATIVE_INFINITY : cenario.margemBps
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
  const [periodo, setPeriodo] = useState<Periodo>('6')
  const [coluna, setColuna] = useState<Coluna>('resultado')
  const [direcao, setDirecao] = useState<Direcao>('desc')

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
      setDirecao((atual) => (atual === 'asc' ? 'desc' : 'asc'))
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

  /**
   * Totais somados antes de dividir.
   *
   * A margem do conjunto sai de `Σ resultado / Σ receita líquida`, e o ticket de
   * `Σ bilheteria / Σ pagantes` — nunca da média das margens nem da média dos
   * tickets. Média de razão não é a razão das somas, e o rodapé discordaria das
   * linhas logo acima dele. Mesmas funções puras que o servidor usa.
   */
  const total = useMemo(() => {
    const cenarios = visiveis.map(valeAgora)
    const receita = somarLista(cenarios.map((cenario) => cenario.receitaBruta))
    const liquida = somarLista(cenarios.map((cenario) => cenario.receitaLiquida))
    const custo = somarLista(cenarios.map((cenario) => cenario.custoTotal))
    const resultado = somarLista(cenarios.map((cenario) => cenario.resultado))
    const pagantes = visiveis.reduce((soma, evento) => soma + (evento.publicoPagante ?? 0), 0)
    const bilheteria = somarLista(
      visiveis.map((evento) => evento.receitaBilheteriaRealizadaCentavos),
    )
    return {
      receita,
      liquida,
      custo,
      resultado,
      pagantes,
      margemBps: margem(resultado, liquida),
      ticketCentavos: ticketMedio(bilheteria, pagantes),
    }
  }, [visiveis])

  const barras: BarraDoGrafico[] = useMemo(
    () =>
      visiveis.slice(0, LIMITE_NO_GRAFICO).map((evento) => ({
        id: evento.id,
        rotulo: rotuloDoEixo(evento.dataInicio, timezone),
        valor: valeAgora(evento).resultado,
        titulo: `${evento.nome} — ${formatarDataCurta(evento.dataInicio, timezone)}: ${formatarValorCompacto(valeAgora(evento).resultado)}`,
      })),
    [visiveis, timezone],
  )

  return (
    <div className="mx-auto w-full max-w-rota">
      <CabecalhoDePagina
        titulo="Comparativo"
        apoio={
          visiveis.length > 0 ? (
            <>
              {plural(visiveis.length, 'evento comparado', 'eventos comparados')}
              {' · resultado somado de '}
              <Valor centavos={total.resultado} lucro className="text-xs" />
            </>
          ) : null
        }
        acoes={
          <Botao variante="secundario" comoFilho>
            <Link href="/eventos">Ver lista de eventos</Link>
          </Botao>
        }
      />

      <BarraDeFiltros>
        <FiltroSimples
          rotulo="Período"
          valor={periodo}
          aoMudar={(valor) => setPeriodo(valor as Periodo)}
          opcoes={[
            { valor: '3', rotulo: 'Últimos 3 meses' },
            { valor: '6', rotulo: 'Últimos 6 meses' },
            { valor: '12', rotulo: 'Últimos 12 meses' },
            { valor: 'tudo', rotulo: 'Todo o histórico' },
          ]}
        />
      </BarraDeFiltros>

      {visiveis.length === 0 ? (
        <Vazio
          titulo={
            comparaveis.length === 0 ? 'Nada para comparar ainda' : 'Nenhum evento neste período'
          }
          descricao={
            comparaveis.length === 0
              ? 'O comparativo ganha sentido a partir do segundo evento. Crie um e duplique-o na semana seguinte.'
              : 'Abra o período para alcançar eventos mais antigos.'
          }
          acao={
            comparaveis.length === 0 ? (
              <Botao variante="primario" comoFilho>
                <Link href="/eventos">Ir para eventos</Link>
              </Botao>
            ) : null
          }
        />
      ) : (
        <>
          <section className="px-4 py-6 sm:px-6">
            <GraficoDeBarras
              barras={barras}
              altura={132}
              tom="acento"
              legenda={
                visiveis.length > LIMITE_NO_GRAFICO
                  ? `Resultado por evento — os ${LIMITE_NO_GRAFICO} primeiros da ordenação`
                  : 'Resultado por evento'
              }
            />
          </section>

          <section className="px-4 pb-6 sm:px-6">
            <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
              {/* Celular: lista empilhada. Rolagem lateral esconderia justamente
                  a coluna de resultado, que é o motivo da tela existir. */}
              <ul className="md:hidden">
                {visiveis.map((evento) => (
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
              <div className="hidden overflow-x-auto md:block">
                <table className="linhas-alternadas w-full border-collapse">
                  <thead>
                    <tr className="border-b border-linha bg-afundado text-2xs uppercase tracking-[0.11em] text-tinta3">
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
                      >
                        Margem
                      </Cabecalho>
                      <Cabecalho
                        coluna="pagantes"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                      >
                        Pagantes
                      </Cabecalho>
                      <Cabecalho
                        coluna="ticket"
                        atual={coluna}
                        direcao={direcao}
                        aoOrdenar={ordenarPor}
                        alinhamento="direita"
                      >
                        Ticket médio
                      </Cabecalho>
                    </tr>
                  </thead>

                  <tbody>
                    {visiveis.map((evento) => (
                      <LinhaComparada key={evento.id} evento={evento} timezone={timezone} />
                    ))}
                  </tbody>

                  <tfoot>
                    <tr className="border-t border-linha bg-afundado/60 text-sm">
                      <th className="px-4 py-2.5 text-left text-xs font-medium text-tinta3">
                        {plural(visiveis.length, 'evento', 'eventos')}
                      </th>
                      <td />
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <Valor
                          centavos={total.receita}
                          semSimbolo
                          className="text-sm text-tinta2"
                        />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <Valor centavos={total.custo} semSimbolo className="text-sm text-tinta2" />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <Valor
                          centavos={total.resultado}
                          lucro
                          destacado
                          semSimbolo
                          className="text-sm"
                        />
                      </td>
                      <td
                        className={cn(
                          'num whitespace-nowrap px-3 py-2.5 text-right text-sm',
                          total.margemBps < 0 ? 'valor-negativo' : 'text-tinta2',
                        )}
                      >
                        {total.liquida === 0 ? '—' : formatarPercentual(total.margemBps, 1)}
                      </td>
                      <td className="num whitespace-nowrap px-3 py-2.5 text-right text-sm text-tinta2">
                        {total.pagantes > 0 ? total.pagantes.toLocaleString('pt-BR') : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right">
                        {total.ticketCentavos > 0 ? (
                          <Valor
                            centavos={total.ticketCentavos}
                            semSimbolo
                            className="text-sm text-tinta2"
                          />
                        ) : (
                          <span className="text-sm text-tinta3">—</span>
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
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
          'flex w-full items-center gap-1 px-3 py-2 uppercase',
          'transition-colors duration-[var(--dur-1)] hover:text-tinta2',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foco',
          alinhamento === 'direita' ? 'justify-end' : 'justify-start',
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
    <span aria-hidden className="text-acento">
      {direcao === 'asc' ? '↑' : '↓'}
    </span>
  )
}

function LinhaComparada({ evento, timezone }: { evento: EventoNaLista; timezone: string }) {
  const cenario = valeAgora(evento)

  return (
    <tr
      className={cn(
        'group border-b border-linha-sutil last:border-0',
        'transition-colors duration-[var(--dur-1)] hover:bg-realce/70',
      )}
    >
      <td className="px-4 py-2.5">
        <Link
          href={`/eventos/${evento.id}`}
          className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
        >
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="pequeno" />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm text-tinta group-hover:underline">
                {evento.nome}
              </span>
              <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                {ROTULO_STATUS[evento.status]}
              </Etiqueta>
            </span>
            {evento.localNome ? (
              <span className="block truncate text-xs text-tinta3">{evento.localNome}</span>
            ) : null}
          </span>
        </Link>
      </td>
      <td className="num whitespace-nowrap px-3 py-2.5 text-sm text-tinta2">
        {formatarDataCurta(evento.dataInicio, timezone)}
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.receitaBruta} semSimbolo className="text-sm text-tinta2" />
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.custoTotal} semSimbolo className="text-sm text-tinta2" />
      </td>
      <td className="coluna-valor whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.resultado} destacado lucro semSimbolo className="text-sm" />
        {!evento.temRealizado ? <span className="block text-2xs text-tinta3">orçado</span> : null}
      </td>
      <td
        className={cn(
          'num whitespace-nowrap px-3 py-2.5 text-right text-sm',
          cenario.margemBps < 0 ? 'valor-negativo' : 'text-tinta2',
        )}
      >
        {cenario.receitaLiquida === 0 ? '—' : formatarPercentual(cenario.margemBps, 1)}
      </td>
      <td className="num whitespace-nowrap px-3 py-2.5 text-right text-sm text-tinta2">
        {evento.publicoPagante ? evento.publicoPagante.toLocaleString('pt-BR') : '—'}
      </td>
      <td className="whitespace-nowrap px-4 py-2.5 text-right">
        {evento.ticketMedioCentavos > 0 ? (
          <Valor centavos={evento.ticketMedioCentavos} semSimbolo className="text-sm text-tinta2" />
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
    <li className="border-b border-linha-sutil last:border-0">
      <Link
        href={`/eventos/${evento.id}`}
        className="block px-4 py-3 transition-colors duration-[var(--dur-1)] active:bg-realce"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-tinta">{evento.nome}</span>
            <span className="num mt-0.5 block text-xs text-tinta3">
              {formatarDataCurta(evento.dataInicio, timezone)}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <Valor centavos={cenario.resultado} destacado lucro className="text-sm" />
            {!evento.temRealizado ? (
              <span className="block text-2xs text-tinta3">orçado</span>
            ) : null}
          </span>
        </div>

        <dl className="mt-2 grid grid-cols-3 gap-2 text-2xs">
          <Medida rotulo="Margem">
            <span className={cn('num', cenario.margemBps < 0 ? 'valor-negativo' : 'text-tinta2')}>
              {cenario.receitaLiquida === 0 ? '—' : formatarPercentual(cenario.margemBps, 1)}
            </span>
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
