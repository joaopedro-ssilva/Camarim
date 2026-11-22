'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { useAtalho } from '@/components/ui/atalho'
import { usePreferencia } from '@/components/providers/preferencias'
import { Etiqueta, Percentual, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import {
  IconeCalendario,
  IconeChevron,
  IconeComparativo,
  IconeDuplicar,
  IconeGrade,
  IconeLista,
  IconeLixeira,
  IconeOrdenar,
} from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { FiltroSimples } from '@/components/ui/selecao'
import { BarraDeVidro, CampoDeBusca, ControleSegmentado } from '@/components/ui/segmentado'
import { BotaoDeDensidade, useDensidadeDaLeitura } from '@/components/grades/densidade'
import { useAvisos } from '@/components/ui/avisos'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { useImagensDisponiveis } from '@/components/providers/permissoes'
import { dataISODeInstante, formatarDataCurta, formatarHora, type DataISO } from '@/lib/dates'
import { buscar, criar, enviarImagem, mensagemDoErro, remover as apagar } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { ACEITE_DE_CAPA, validarCapa } from '@/modules/eventos/capa'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import type { EventoNaLista } from '@/modules/eventos/types'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'
import { CartazDeEvento } from './cartaz-de-evento'
import { EventosArquivados } from './eventos-arquivados'
import { BotaoMaisLinhas, useMaisLinhas } from '@/components/ui/mais-linhas'
import { FormularioDeEvento } from './formulario-de-evento'

type Ordenacao = 'data' | 'resultado' | 'margem'
type Modo = 'cartaz' | 'tabela'

/** O resultado que vale agora: apurado onde houve apuração, orçado no resto. */
const resultadoVigente = (evento: EventoNaLista) =>
  (evento.temRealizado ? evento.realizado : evento.orcado).resultado

/**
 * Lista de eventos (design system, telas Eventos e Eventos · cartaz).
 *
 * Dois modos, e trocar entre eles é estado local (seção 7): CARTAZ, o padrão,
 * separa próximas de passadas e mostra cada festa como pôster; TABELA é a
 * leitura densa de antes, com receita, custo e público lado a lado. Busca,
 * status e ordem valem para os dois.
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
  arquivadosIniciais,
  timezone,
  hoje,
  podeEditar,
  podeExcluir,
  abrirFormulario = false,
}: {
  inicial: EventoNaLista[]
  arquivadosIniciais: EventoNaLista[]
  timezone: string
  /** O dia civil de hoje no fuso da organização, calculado no servidor. */
  hoje: DataISO
  podeEditar: boolean
  /** Excluir de vez: só o dono. */
  podeExcluir: boolean
  /** Intenção vinda do atalho N do início, lida no servidor. */
  abrirFormulario?: boolean
}) {
  const router = useRouter()
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [busca, setBusca] = useState('')
  const [densidade, alternarDensidade] = useDensidadeDaLeitura()
  const [status, setStatus] = useState<StatusEvento | 'todos'>('todos')
  // Lembrados entre visitas (lib/preferencias.ts); busca e status, não — são da hora.
  const [ordenacao, setOrdenacao] = usePreferencia<Ordenacao>('eventos.ordem', 'data', ['data', 'resultado', 'margem'])
  const [modo, setModo] = usePreferencia<Modo>('eventos.modo', 'cartaz', ['cartaz', 'tabela'])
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
    onSuccess: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.eventosArquivados() }),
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
      if (ordenacao === 'resultado') return resultadoVigente(b) - resultadoVigente(a)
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

  /*
   * Próximas e passadas, pelo DIA CIVIL no fuso da organização — a festa de
   * hoje é próxima até a meia-noite, mesmo que já tenha começado. Por data, as
   * próximas vão da mais perto para a mais longe (a ordem em que se trabalha
   * nelas) e as passadas da mais recente para trás.
   */
  const secoes = useMemo(() => {
    const proximas: EventoNaLista[] = []
    const passadas: EventoNaLista[] = []
    for (const evento of visiveis) {
      const dia = dataISODeInstante(evento.dataInicio, timezone)
      if (dia >= hoje) proximas.push(evento)
      else passadas.push(evento)
    }
    if (ordenacao === 'data') proximas.reverse()
    return { proximas, passadas }
  }, [visiveis, timezone, hoje, ordenacao])

  const fotos = useFotosDoCartaz()
  // Tabela e lista empilhada desenham em lotes; os cartazes, sob demanda (CSS).
  const emLotes = useMaisLinhas(visiveis)

  function cartazes(lista: EventoNaLista[]) {
    return lista.map((evento) => (
      <CartazDeEvento
        key={evento.id}
        evento={evento}
        timezone={timezone}
        hoje={hoje}
        foto={fotos.previas[evento.id] ?? evento.capaUrl}
        podeEditar={podeEditar}
        aoPedirFoto={() => fotos.pedir(evento.id)}
        aoRemoverFoto={evento.capaUrl ? () => fotos.remover(evento.id) : undefined}
        enviandoFoto={fotos.enviando(evento.id)}
      />
    ))
  }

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
            <div className="vidro-fino rounded-[13px] p-1">
              <ControleSegmentado
                rotulo="Modo de visualização"
                tamanho="sm"
                valor={modo}
                aoMudar={setModo}
                opcoes={[
                  {
                    valor: 'cartaz',
                    rotulo: (
                      <span className="flex items-center gap-1.75">
                        <IconeGrade className="size-3.75" />
                        Cartaz
                      </span>
                    ),
                  },
                  {
                    valor: 'tabela',
                    rotulo: (
                      <span className="flex items-center gap-1.75">
                        <IconeLista className="size-3.75" />
                        Tabela
                      </span>
                    ),
                  },
                ]}
              />
            </div>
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
          comAtalho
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
              { valor: 'data', rotulo: 'Por data' },
              { valor: 'resultado', rotulo: 'Maior resultado' },
              { valor: 'margem', rotulo: 'Maior margem' },
            ]}
          />
        </span>
        {/* Só onde há tabela: no modo Cartaz e abaixo de @4xl a lista é de cartões. */}
        {modo !== 'cartaz' ? (
          <span className="hidden @4xl:inline-flex">
            <BotaoDeDensidade densidade={densidade} alternar={alternarDensidade} />
          </span>
        ) : null}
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
      ) : modo === 'cartaz' ? (
        <>
          {secoes.proximas.length > 0 ? (
            <SecaoDeCartazes
              titulo="Próximas"
              quantidade={secoes.proximas.length}
              apoio={apoioDasProximas(secoes.proximas)}
            >
              {cartazes(secoes.proximas)}
            </SecaoDeCartazes>
          ) : null}
          {secoes.passadas.length > 0 ? (
            <SecaoDeCartazes
              titulo="Passadas"
              quantidade={secoes.passadas.length}
              apoio={apoioDasPassadas(secoes.passadas)}
            >
              {cartazes(secoes.passadas)}
            </SecaoDeCartazes>
          ) : null}
          {fotos.seletor}
        </>
      ) : (
        <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
          {/*
            Abaixo de 56rem de CONTEÚDO (container query, não janela): cartão por
            evento. Num notebook a barra lateral come 264px, e a janela de 1024
            deixava a tabela com ~760px — o nome do evento sumia atrás da etiqueta.
          */}
          <ul className="@4xl:hidden">
            {emLotes.visiveis.map((evento) => (
              <CartaoDeEvento key={evento.id} evento={evento} timezone={timezone} />
            ))}
          </ul>

          <div className="hidden overflow-x-auto @4xl:block">
            <table data-densidade={densidade} className="tabela-leitura w-full [&_thead_th]:!border-t-0">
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
                  {/* Colunas de apoio só com folga: o nome vem primeiro. */}
                  <th className="hidden @5xl:table-cell w-21 text-right">Margem</th>
                  <th className="hidden @5xl:table-cell w-21 text-right">Público</th>
                  <th className="w-11 !pr-2" />
                </tr>
              </thead>
              <tbody>
                {emLotes.visiveis.map((evento) => (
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
          <BotaoMaisLinhas restantes={emLotes.restantes} aoClicar={emLotes.mostrarMais} />
        </section>
      )}

      <EventosArquivados
        inicial={arquivadosIniciais}
        timezone={timezone}
        podeRestaurar={podeEditar}
        podeExcluir={podeExcluir}
      />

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

function SecaoDeCartazes({
  titulo,
  quantidade,
  apoio,
  children,
}: {
  titulo: string
  quantidade: number
  apoio: ReactNode
  children: ReactNode
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-linha pb-3">
        <span className="flex items-baseline gap-3">
          <h2 className="cartaz cartaz-secao text-tinta-forte">{titulo}</h2>
          <span className="cartaz cartaz-medio num font-semibold text-tinta3">{quantidade}</span>
        </span>
        <span className="num text-xs text-tinta3">{apoio}</span>
      </div>
      {/* Largura mínima de cartaz, não número de colunas: quatro a 1440, uma no celular. */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-5">{children}</div>
    </section>
  )
}

/**
 * O que as próximas prometem, SEM o cancelado: cancelado sai de toda soma, e o
 * texto diz isso quando há um na seção — senão o número parece menor do que os
 * cartazes na tela sugerem.
 */
function apoioDasProximas(eventos: EventoNaLista[]): ReactNode {
  const contam = eventos.filter(entraNasAgregacoes)
  const fora = eventos.length - contam.length
  const previsto = contam.reduce((soma, evento) => soma + evento.orcado.resultado, 0)
  return (
    <>
      <Valor centavos={previsto} /> previstos
      {fora > 0 ? ` · sem contar ${fora === 1 ? 'o cancelado' : `os ${fora} cancelados`}` : null}
    </>
  )
}

function apoioDasPassadas(eventos: EventoNaLista[]): string {
  const contam = eventos.filter(entraNasAgregacoes)
  const apuradas = contam.filter((evento) => evento.temRealizado).length
  const aguardando = contam.length - apuradas
  const partes = [plural(apuradas, 'apurada', 'apuradas')]
  if (aguardando > 0) partes.push(`${aguardando} aguardando apuração`)
  return partes.join(' · ')
}

/**
 * Foto do cartaz. Um seletor de arquivo para a tela inteira, e o envio por
 * evento (`/api/eventos/[id]/capa`), que recomprime e guarda no Blob.
 *
 * Otimista como o resto (seção 7): a prévia local aparece no cartaz no mesmo
 * quadro em que o arquivo é escolhido, e vira a URL de verdade quando o envio
 * volta. Se o envio falhar, a prévia sai e o aviso diz por quê.
 *
 * Sem armazenamento neste ambiente, o botão abre o "Em breve" em vez de fingir.
 */
function useFotosDoCartaz() {
  const avisos = useAvisos()
  const clienteDeQuery = useQueryClient()
  const imagensDisponiveis = useImagensDisponiveis()
  const entrada = useRef<HTMLInputElement>(null)
  const alvo = useRef<string | null>(null)
  const [previas, setPrevias] = useState<Record<string, string>>({})
  const [emBreve, setEmBreve] = useState(false)

  function tirarPrevia(eventoId: string) {
    setPrevias((atual) => {
      const url = atual[eventoId]
      if (url) URL.revokeObjectURL(url)
      const { [eventoId]: _removida, ...resto } = atual
      return resto
    })
  }

  function gravarNoCache(eventoId: string, capaUrl: string | null) {
    clienteDeQuery.setQueryData<EventoNaLista[]>(chaves.eventos(), (atual) =>
      atual?.map((evento) => (evento.id === eventoId ? { ...evento, capaUrl } : evento)),
    )
  }

  const enviar = useMutation({
    mutationFn: ({ eventoId, arquivo }: { eventoId: string; arquivo: File }) =>
      enviarImagem<{ capaUrl: string }>(`/api/eventos/${eventoId}/capa`, arquivo),
    onSuccess: ({ capaUrl }, { eventoId }) => {
      gravarNoCache(eventoId, capaUrl)
      tirarPrevia(eventoId)
    },
    onError: (erro, { eventoId }) => {
      tirarPrevia(eventoId)
      avisos.falhou('Não consegui salvar a foto', mensagemDoErro(erro))
    },
  })

  const remover = useMutation({
    mutationFn: (eventoId: string) => apagar<{ capaUrl: null }>(`/api/eventos/${eventoId}/capa`),
    onMutate: async (eventoId) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.eventos() })
      const anterior = clienteDeQuery.getQueryData<EventoNaLista[]>(chaves.eventos())
      gravarNoCache(eventoId, null)
      return { anterior }
    },
    onError: (erro, _eventoId, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.eventos(), contexto.anterior)
      avisos.falhou('Não consegui tirar a foto', mensagemDoErro(erro))
    },
  })

  function pedir(eventoId: string) {
    if (!imagensDisponiveis) {
      setEmBreve(true)
      return
    }
    alvo.current = eventoId
    entrada.current?.click()
  }

  const seletor = (
    <>
      <input
        ref={entrada}
        type="file"
        accept={ACEITE_DE_CAPA}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0]
          const eventoId = alvo.current
          evento.target.value = ''
          if (!arquivo || !eventoId) return
          const problema = validarCapa(arquivo)
          if (problema) {
            avisos.falhou('Não deu para usar essa imagem', problema)
            return
          }
          const url = URL.createObjectURL(arquivo)
          setPrevias((atual) => ({ ...atual, [eventoId]: url }))
          enviar.mutate({ eventoId, arquivo })
        }}
      />
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Foto do cartaz"
        detalhe="Quando estiver no ar, a foto que você escolher fica guardada e aparece no cartaz do evento para toda a equipe."
      />
    </>
  )

  return {
    previas,
    pedir,
    remover: (eventoId: string) => remover.mutate(eventoId),
    enviando: (eventoId: string) => enviar.isPending && enviar.variables?.eventoId === eventoId,
    seletor,
  }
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
          {/*
            O nome tem a linha dele inteira; a etiqueta desce para junto do local.
            Lado a lado, quem encolhia era o nome — até sumir atrás da etiqueta.
          */}
          <span className="min-w-0">
            <span
              title={evento.nome}
              className={cn(
                'block truncate text-base font-medium group-hover:underline',
                cancelado ? 'text-tinta3 line-through' : 'text-tinta-forte',
              )}
            >
              {evento.nome}
            </span>
            <span className="mt-1 flex min-w-0 items-center gap-2">
              <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                {ROTULO_STATUS[evento.status]}
              </Etiqueta>
              {evento.localNome ? (
                <span className="truncate text-xs text-tinta3">{evento.localNome}</span>
              ) : null}
            </span>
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
        {!evento.temRealizado ? <span className="block text-2xs text-tinta3">previsto</span> : null}
      </td>
      <td className="hidden @5xl:table-cell whitespace-nowrap text-right text-sm font-medium">
        {cenario.receitaBruta === 0 ? (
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
      <td className="hidden @5xl:table-cell num whitespace-nowrap text-right text-sm font-medium text-tinta">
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
    <li className="desenho-sob-demanda-linha border-b border-linha-sutil last:border-0">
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
              <span className="block text-2xs text-tinta3">previsto</span>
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
