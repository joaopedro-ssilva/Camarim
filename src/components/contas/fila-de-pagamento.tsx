'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { LinhaEmAberto } from '@/components/contas/linha-de-conta'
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
import { distanciaEmDias, formatarDataCurta } from '@/lib/dates'
import { somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { usePreferencia } from '@/components/providers/preferencias'
import type { PendenciaVisivel } from '@/modules/custos/types'

type Janela = 'vencidas' | 'semana' | 'todas'

/** Quantos dias "esta semana" abrange. Sete, contados de hoje. */
const DIAS_DA_SEMANA = 7

/**
 * A fila de pagamento da organização inteira.
 *
 * Por que esta tela existe: contas a pagar era só uma ABA DENTRO de um evento.
 * Quem faz seis festas no mês tinha de abrir seis eventos para descobrir o que
 * vence quinta — e a pergunta "o que eu tenho que pagar esta semana" não é uma
 * pergunta sobre um evento, é sobre a produtora.
 *
 * O dado já existia: `/api/custos/pendencias` sempre respondeu sem `eventoId`,
 * e o Início já consumia dela o total e a contagem de vencidas. Faltava a tela.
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
  hoje,
  podeEditar,
}: {
  inicial: PendenciaVisivel[]
  /** Dia civil no fuso da organização. Nunca `new Date()` no cliente. */
  hoje: string
  podeEditar: boolean
}) {
  const { contas, marcar, registrarPagamento } = usePendencias(inicial)
  const [janela, setJanela] = usePreferencia<Janela>('contas.janela', 'todas', ['vencidas', 'semana', 'todas'])
  const [doEvento, setDoEvento] = useState('todos')
  const [daCategoria, setDaCategoria] = useState('todas')
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set())
  const [pagando, setPagando] = useState<string | null>(null)

  const limiteDaSemana = useMemo(() => emDias(hoje, DIAS_DA_SEMANA), [hoje])

  const vencidas = contas.filter((conta) => estaVencida(conta, hoje))

  /** Eventos e categorias que de fato têm conta em aberto. */
  const eventos = useMemo(() => {
    const mapa = new Map<string, { nome: string; cor: string | null; contas: number }>()
    for (const conta of contas) {
      const atual = mapa.get(conta.eventoId)
      if (atual) atual.contas += 1
      else
        mapa.set(conta.eventoId, {
          nome: conta.eventoNome,
          cor: conta.eventoCor,
          contas: 1,
        })
    }
    return [...mapa.entries()].sort((a, b) => a[1].nome.localeCompare(b[1].nome, 'pt-BR'))
  }, [contas])

  const categorias = useMemo(() => {
    const mapa = new Map<string, string>()
    for (const conta of contas) mapa.set(conta.categoriaId, conta.categoriaNome)
    return [...mapa.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [contas])

  const visiveis = useMemo(
    () =>
      contas.filter((conta) => {
        if (doEvento !== 'todos' && conta.eventoId !== doEvento) return false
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

  /** Grupos por data de vencimento, na ordem em que o servidor devolveu. */
  const porVencimento = useMemo(() => {
    const grupos: Array<{ data: string | null; itens: PendenciaVisivel[] }> = []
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
  const desenhadas = useMemo(() => new Set(emLotes.visiveis.map((conta) => conta.id)), [emLotes.visiveis])

  const totalVisivel = somarLista(visiveis.map((conta) => conta.valorEmAbertoCentavos))
  const selecionadasValidas = visiveis.filter((conta) => selecionadas.has(conta.id))
  const totalSelecionado = somarLista(
    selecionadasValidas.map((conta) => conta.valorEmAbertoCentavos),
  )
  const percentuaisVisiveis = visiveis.filter((conta) => conta.tipoValor === 'percentual').length

  function alternarSelecao(id: string) {
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(id)) proximas.delete(id)
      else proximas.add(id)
      return proximas
    })
  }

  function pagarSelecionadas() {
    for (const conta of selecionadasValidas) {
      marcar.mutate({ id: conta.id, mudanca: { statusPagamento: 'pago' } })
    }
    setSelecionadas(new Set())
  }

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Contas a pagar"
        apoio={
          contas.length === 0
            ? 'Nada em aberto em nenhuma festa.'
            : `${plural(contas.length, 'conta em aberto', 'contas em aberto')} em ${plural(
                eventos.length,
                'festa',
                'festas',
              )}.`
        }
        acoes={
          <Vidro className="flex items-center gap-6 px-5 py-3">
            <span className="flex flex-col gap-0.5">
              <span className="rotulo !text-2xs">Em aberto</span>
              <Valor
                centavos={somarLista(contas.map((conta) => conta.valorEmAbertoCentavos))}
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
              centavos={somarLista(vencidas.map((conta) => conta.valorEmAbertoCentavos))}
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
        {eventos.length > 1 ? (
          <FiltroSimples
            rotulo="Festa"
            valor={doEvento}
            aoMudar={setDoEvento}
            className="w-56"
            opcoes={[
              { valor: 'todos', rotulo: 'Todas as festas' },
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
                ? 'Toda conta lançada nas festas está paga. O que entrar com data de vencimento aparece aqui, na ordem de quem vence primeiro.'
                : 'Afrouxe o prazo, a festa ou a categoria para ver as outras contas.'
            }
          />
        ) : (
          porVencimento.map((grupo, indice) => {
            const vencido = grupo.data !== null && grupo.data < hoje
            const itensDesenhados = grupo.itens.filter((conta) => desenhadas.has(conta.id))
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
                      centavos={somarLista(grupo.itens.map((conta) => conta.valorEmAbertoCentavos))}
                      className="font-semibold text-tinta-forte"
                    />
                  </span>
                </div>
                <ul>
                  {itensDesenhados.map((conta) => (
                    <LinhaEmAberto
                      key={conta.id}
                      custo={conta}
                      valor={conta.valorEmAbertoCentavos}
                      hoje={hoje}
                      podeEditar={podeEditar}
                      selecionada={selecionadas.has(conta.id)}
                      aoSelecionar={() => alternarSelecao(conta.id)}
                      aberta={pagando === conta.id}
                      aoAbrir={() => setPagando(pagando === conta.id ? null : conta.id)}
                      aoConfirmar={(pagamento) => {
                        registrarPagamento.mutate({ id: conta.id, pagamento })
                        setPagando(null)
                      }}
                      evento={
                        <Link
                          href={`/eventos/${conta.eventoId}`}
                          className="inline-flex items-center gap-1.5 text-tinta2 hover:text-tinta"
                        >
                          <span aria-hidden>·</span>
                          <EmblemaDeEvento
                            nome={conta.eventoNome}
                            cor={conta.eventoCor}
                            tamanho="mini"
                          />
                          {conta.eventoNome}
                        </Link>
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
function estaVencida(conta: PendenciaVisivel, hoje: string): boolean {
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
