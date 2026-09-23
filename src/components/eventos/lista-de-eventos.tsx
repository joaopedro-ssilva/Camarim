'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { useAtalho } from '@/components/ui/atalho'
import { Etiqueta, Percentual, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import {
  IconeCalendario,
  IconeChevron,
  IconeComparativo,
  IconeDuplicar,
  IconeLixeira,
  IconeOrdenar,
} from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { FiltroSimples } from '@/components/ui/selecao'
import { BarraDeVidro, CampoDeBusca } from '@/components/ui/segmentado'
import { useAvisos } from '@/components/ui/avisos'
import { formatarDataCurta, formatarHora } from '@/lib/dates'
import { buscar, criar, mensagemDoErro } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import type { EventoNaLista } from '@/modules/eventos/types'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'
import { FormularioDeEvento } from './formulario-de-evento'

type Ordenacao = 'data' | 'resultado' | 'margem'

/**
 * Lista de eventos (design system, tela Eventos).
 *
 * Regra de aceite da seção 7: depois do carregamento inicial, NADA nesta tela
 * mostra indicador de carregamento. Busca, filtro de status e ordenação são
 * estado local sobre a lista já em memória, na barra de vidro do topo. Só
 * criar e duplicar vão ao servidor, e ambos com feedback no próprio botão.
 *
 * A tabela é sólida (dado não fica atrás de vidro) e a coluna de resultado
 * ganha um véu da própria cor: lima apurado, violeta orçado, rosa prejuízo.
 * No celular vira lista empilhada — rolagem lateral esconderia justamente a
 * coluna de resultado.
 */
export function ListaDeEventos({
  inicial,
  timezone,
  podeEditar,
  abrirFormulario = false,
}: {
  inicial: EventoNaLista[]
  timezone: string
  podeEditar: boolean
  /** Intenção vinda do atalho N do início, lida no servidor. */
  abrirFormulario?: boolean
}) {
  const router = useRouter()
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<StatusEvento | 'todos'>('todos')
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('data')
  const [formularioAberto, setFormularioAberto] = useState(abrirFormulario)
  const [duplicando, setDuplicando] = useState<EventoNaLista | null>(null)

  // O mesmo N do início, agora sem viagem ao servidor: já estamos na tela certa.
  useAtalho('n', () => setFormularioAberto(true), {
    descricao: 'Criar evento',
    ativo: podeEditar && !formularioAberto && !duplicando,
  })

  const { data: eventos = inicial } = useQuery({
    queryKey: chaves.eventos(),
    // A API devolve JSON, onde Date virou string: reidrata antes de guardar
    // no cache, para o componente nunca ver os dois formatos. Ver lib/wire.ts.
    queryFn: async () =>
      (await buscar<EventoNaListaSerializado[]>('/api/eventos')).map(reidratarEvento),
    initialData: inicial,
  })

  const arquivar = useMutation({
    mutationFn: (evento: EventoNaLista) =>
      criar<{ arquivado: boolean }>(`/api/eventos/${evento.id}/arquivar`, {}),
    // Otimista: a linha some na hora. Se o servidor recusar, ela volta e o
    // aviso explica o motivo (seção 7).
    onMutate: async (evento) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.eventos() })
      const anterior = clienteDeQuery.getQueryData<EventoNaLista[]>(chaves.eventos())
      clienteDeQuery.setQueryData<EventoNaLista[]>(chaves.eventos(), (atual) =>
        (atual ?? []).filter((item) => item.id !== evento.id),
      )
      return { anterior }
    },
    onError: (erro, _evento, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.eventos(), contexto.anterior)
      avisos.falhou('Não consegui arquivar', mensagemDoErro(erro))
    },
  })

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const filtrados = eventos.filter((evento) => {
      if (status !== 'todos' && evento.status !== status) return false
      if (termo === '') return true
      return (
        evento.nome.toLowerCase().includes(termo) ||
        (evento.localNome ?? '').toLowerCase().includes(termo)
      )
    })

    return [...filtrados].sort((a, b) => {
      if (ordenacao === 'resultado') return b.realizado.resultado - a.realizado.resultado
      if (ordenacao === 'margem') return b.realizado.margemBps - a.realizado.margemBps
      return b.dataInicio.valueOf() - a.dataInicio.valueOf()
    })
  }, [eventos, busca, status, ordenacao])

  /**
   * O "a pagar" do cabeçalho, e ele NÃO é a soma da lista visível.
   *
   * Cancelado e arquivado ficam fora de qualquer agregação, e este total já
   * somou tudo que aparecia na tela: com um evento cancelado de porte grande,
   * o cabeçalho anunciava dívida que não existe. A lista continua MOSTRANDO
   * cancelado — é para isso que existe o filtro de status —, mas não soma.
   */
  const totalEmAberto = useMemo(
    () =>
      visiveis
        .filter(entraNasAgregacoes)
        .reduce((soma, evento) => soma + evento.custosPendentesCentavos, 0),
    [visiveis],
  )

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Eventos"
        apoio={
          <>
            {plural(visiveis.length, 'evento', 'eventos')}
            {totalEmAberto > 0 ? (
              <>
                {' · '}
                <span className="text-critico">
                  <Valor centavos={totalEmAberto} /> a pagar
                </span>
              </>
            ) : null}
          </>
        }
        acoes={
          <>
            <Botao variante="secundario" comoFilho>
              <Link href="/comparativo">
                <IconeComparativo className="size-4" />
                Comparar
              </Link>
            </Botao>
            {podeEditar ? (
              <Botao variante="primario" tecla="N" onClick={() => setFormularioAberto(true)}>
                Criar evento
              </Botao>
            ) : null}
          </>
        }
      />

      <BarraDeVidro className="flex-wrap">
        <CampoDeBusca
          valor={busca}
          aoMudar={setBusca}
          placeholder="Buscar por nome ou local"
          rotulo="Buscar evento"
          className="basis-60"
        />
        <FiltroSimples
          rotulo="Status"
          valor={status}
          aoMudar={(valor) => setStatus(valor as StatusEvento | 'todos')}
          className="w-full sm:w-50"
          opcoes={[
            { valor: 'todos', rotulo: 'Todos os status' },
            ...Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => ({ valor, rotulo })),
          ]}
        />
        <span className="relative flex w-full items-center sm:w-50">
          <IconeOrdenar
            aria-hidden
            className="pointer-events-none absolute left-3 z-10 size-4 text-tinta3"
          />
          <FiltroSimples
            rotulo="Ordenar por"
            valor={ordenacao}
            aoMudar={(valor) => setOrdenacao(valor as Ordenacao)}
            className="w-full pl-9"
            opcoes={[
              { valor: 'data', rotulo: 'Mais recentes' },
              { valor: 'resultado', rotulo: 'Maior resultado' },
              { valor: 'margem', rotulo: 'Maior margem' },
            ]}
          />
        </span>
      </BarraDeVidro>

      {visiveis.length === 0 ? (
        <section className="solido rounded-[var(--raio-grande)]">
          <Vazio
            icone={<IconeCalendario />}
            titulo={eventos.length === 0 ? 'Nenhuma festa ainda' : 'Nada com esse filtro'}
            descricao={
              eventos.length === 0
                ? 'Crie a primeira. Na próxima, é só duplicar esta e ajustar a data.'
                : 'Mude a busca ou o status para ver outras festas.'
            }
            acao={
              eventos.length === 0 && podeEditar ? (
                <Botao variante="secundario" onClick={() => setFormularioAberto(true)}>
                  Criar evento
                </Botao>
              ) : null
            }
          />
        </section>
      ) : (
        <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
          {/* Celular: cartão por evento. Mesmo dado, outra interface. */}
          <ul className="md:hidden">
            {visiveis.map((evento) => (
              <CartaoDeEvento key={evento.id} evento={evento} timezone={timezone} />
            ))}
          </ul>

          <div className="hidden overflow-x-auto md:block">
            <table className="tabela-leitura w-full [&_thead_th]:!border-t-0">
              <thead>
                <tr>
                  <th className="!pl-6">Evento</th>
                  <th className="w-32">Quando</th>
                  <th className="w-27 text-right">Receita</th>
                  <th className="w-27 text-right">Custo</th>
                  <th className="w-38 text-right">
                    <span aria-hidden>↓ </span>
                    Resultado
                  </th>
                  <th className="w-21 text-right">Margem</th>
                  <th className="w-21 text-right">Público</th>
                  <th className="w-11 !pr-2" />
                </tr>
              </thead>
              <tbody>
                {visiveis.map((evento) => (
                  <LinhaDeEvento
                    key={evento.id}
                    evento={evento}
                    timezone={timezone}
                    podeEditar={podeEditar}
                    aoDuplicar={() => setDuplicando(evento)}
                    aoArquivar={() => arquivar.mutate(evento)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formularioAberto ? (
        <FormularioDeEvento
          aberto
          aoFechar={() => setFormularioAberto(false)}
          aoSalvar={(evento) => {
            setFormularioAberto(false)
            router.push(`/eventos/${evento.id}`)
          }}
        />
      ) : null}

      {duplicando ? (
        <FormularioDeEvento
          aberto
          origem={duplicando}
          aoFechar={() => setDuplicando(null)}
          aoSalvar={(evento) => {
            setDuplicando(null)
            router.push(`/eventos/${evento.id}`)
          }}
        />
      ) : null}
    </Rota>
  )
}

/**
 * O estado de um resultado, que decide a cor da cifra E o véu da coluna:
 * apurado em lima, orçado em violeta, prejuízo em rosa. Evento cancelado sai de
 * todas as somas, então o número dele fica apagado.
 */
function estadoDoResultado(evento: EventoNaLista): 'apurado' | 'previsto' | 'negativo' | 'apagado' {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
  if (evento.status === 'cancelado') return 'apagado'
  if (cenario.resultado < 0) return 'negativo'
  return evento.temRealizado ? 'apurado' : 'previsto'
}

const VEU_DO_ESTADO = {
  apurado: 'veu-apurado',
  previsto: 'veu-previsto',
  negativo: 'veu-negativo',
  apagado: '',
} as const

function LinhaDeEvento({
  evento,
  timezone,
  podeEditar,
  aoDuplicar,
  aoArquivar,
}: {
  evento: EventoNaLista
  timezone: string
  podeEditar: boolean
  aoDuplicar: () => void
  aoArquivar: () => void
}) {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
  const estado = estadoDoResultado(evento)
  const cancelado = evento.status === 'cancelado'

  return (
    <tr className="group">
      <td className="max-w-0 !pl-6">
        <Link
          href={`/eventos/${evento.id}`}
          className="flex min-w-0 items-center gap-3 rounded-[var(--raio)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
        >
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} />
          <span className="min-w-0">
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  'truncate text-base font-medium group-hover:underline',
                  cancelado ? 'text-tinta3 line-through' : 'text-tinta-forte',
                )}
              >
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
      <td className="num whitespace-nowrap text-sm font-medium text-tinta">
        {formatarDataCurta(evento.dataInicio, timezone)}
        <span className="ml-2 text-xs font-normal text-tinta3">
          {formatarHora(evento.dataInicio, timezone)}
        </span>
      </td>
      <td className="whitespace-nowrap text-right">
        <Valor centavos={cenario.receitaBruta} semSimbolo className="text-sm font-medium text-tinta" />
      </td>
      <td className="whitespace-nowrap text-right">
        <Valor centavos={cenario.custoTotal} semSimbolo className="text-sm font-medium text-tinta" />
      </td>
      <td className={cn('whitespace-nowrap text-right', VEU_DO_ESTADO[estado])}>
        <Valor
          centavos={cenario.resultado}
          lucro={estado === 'apurado'}
          previsto={estado === 'previsto'}
          className={cn('block text-md font-semibold', estado === 'apagado' && '!text-tinta3')}
        />
        {!evento.temRealizado ? <span className="block text-2xs text-tinta3">orçado</span> : null}
      </td>
      <td className="whitespace-nowrap text-right text-sm font-medium">
        {cenario.receitaLiquida === 0 ? (
          <span className="text-tinta3">—</span>
        ) : (
          <Percentual
            bps={cenario.margemBps}
            lucro={estado === 'apurado'}
            previsto={estado === 'previsto'}
            className={estado === 'apagado' ? 'text-tinta3' : undefined}
          />
        )}
      </td>
      <td className="num whitespace-nowrap text-right text-sm font-medium text-tinta">
        {evento.publicoTotal > 0 ? (
          evento.publicoTotal.toLocaleString('pt-BR')
        ) : (
          <span className="text-tinta3">—</span>
        )}
      </td>
      <td className="!pr-3">
        <span
          className={cn(
            'flex items-center justify-end',
            'opacity-0 transition-opacity duration-[var(--dur-1)]',
            'group-hover:opacity-100 group-focus-within:opacity-100',
          )}
        >
          <Menu
            titulo={evento.nome}
            gatilho={
              <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${evento.nome}`}>
                <IconeReticencias />
              </Botao>
            }
            itens={[
              {
                rotulo: 'Duplicar edição',
                icone: <IconeDuplicar />,
                aoEscolher: aoDuplicar,
                desabilitado: !podeEditar,
                motivo: 'seu papel não permite criar eventos',
              },
              {
                rotulo: 'Arquivar evento',
                icone: <IconeLixeira />,
                aoEscolher: aoArquivar,
                perigo: true,
                desabilitado: !podeEditar,
              },
            ]}
          />
        </span>
      </td>
    </tr>
  )
}

function CartaoDeEvento({ evento, timezone }: { evento: EventoNaLista; timezone: string }) {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
  const estado = estadoDoResultado(evento)

  return (
    <li className="border-b border-linha-sutil last:border-0">
      <Link
        href={`/eventos/${evento.id}`}
        className="block px-5 py-4 transition-colors duration-[var(--dur-1)] active:bg-realce"
      >
        <div className="flex items-start justify-between gap-3">
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium text-tinta-forte">
              {evento.nome}
            </span>
            <span className="num mt-0.5 block text-xs text-tinta3">
              {formatarDataCurta(evento.dataInicio, timezone)} ·{' '}
              {formatarHora(evento.dataInicio, timezone)}
              {evento.localNome ? ` · ${evento.localNome}` : ''}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <Valor
              centavos={cenario.resultado}
              destacado
              lucro={estado === 'apurado'}
              previsto={estado === 'previsto'}
              className="text-md"
            />
            {!evento.temRealizado ? (
              <span className="block text-2xs text-tinta3">orçado</span>
            ) : null}
          </span>
        </div>

        <div className="mt-2.5 flex items-center gap-2">
          <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
            {ROTULO_STATUS[evento.status]}
          </Etiqueta>
          {evento.custosPendentes > 0 ? (
            <span className="text-xs font-medium text-atencao">
              {plural(evento.custosPendentes, 'conta em aberto', 'contas em aberto')}
            </span>
          ) : null}
          <IconeChevron className="ml-auto size-4 shrink-0 text-tinta3" />
        </div>
      </Link>
    </li>
  )
}
