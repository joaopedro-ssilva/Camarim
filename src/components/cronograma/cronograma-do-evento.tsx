'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeChevron, IconeLapis, IconeMais, IconeMegafone } from '@/components/ui/icones'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, mensagemDoErro } from '@/lib/http'
import {
  dataISODeInstante,
  diferencaEmDias,
  formatarDataCurta,
  formatarHora,
  formatarMesAno,
  hojeISO,
  type DataISO,
} from '@/lib/dates'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CanalVisivel } from '@/modules/canais/types'
import {
  DIAS_DA_SEMANA,
  diasAteOEvento,
  gradeDaCampanha,
} from '@/modules/cronograma/domain/calendario'
import type { CronogramaDoEvento as Cronograma, PostVisivel } from '@/modules/cronograma/types'
import { reidratarCronograma, type CronogramaSerializado } from '@/modules/cronograma/wire'
import { usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { FormularioDePost } from './formulario-de-post'
import { JanelaDaCampanha } from './janela-da-campanha'

/**
 * Divulgação do evento (design system, "Evento · Divulgação").
 *
 * Calendário desenhado à mão, como a especificação exige: uma grade de sete
 * colunas gerada a partir do domingo, UM MÊS por vez com setas, a janela da
 * campanha tingida de violeta e o dia da festa marcado. Nenhuma biblioteca de
 * calendário — o que este produto precisa é uma grade com chips.
 *
 * Toda a geometria vem de `domain/calendario`, que é puro e testado.
 *
 * A campanha não existe até alguém definir a janela. Uma campanha implícita, do
 * dia da criação até a festa, encheria a tela de dias vazios que ninguém pediu.
 */
export function CronogramaDoEvento({
  eventoId,
  dataDoEvento,
  eventoCancelado = false,
  inicial,
  canais,
  timezone,
  podeEditar,
}: {
  eventoId: string
  /** Instante de início do evento; a régua de "faltam N dias" sai dele. */
  dataDoEvento: Date
  eventoCancelado?: boolean
  inicial: Cronograma
  /** Só os canais de DIVULGAÇÃO. */
  canais: CanalVisivel[]
  timezone: string
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [janelaAberta, setJanelaAberta] = useState(false)
  const [postEmFoco, setPostEmFoco] = useState<PostVisivel | null>(null)
  const [diaEmFoco, setDiaEmFoco] = useState<DataISO | null>(null)
  const [indiceDoMes, setIndiceDoMes] = useState<number | null>(null)

  const { data: doCache = inicial } = useQuery({
    queryKey: chaves.cronograma(eventoId),
    queryFn: async () =>
      reidratarCronograma(
        await buscar<CronogramaSerializado>(`/api/cronograma?eventoId=${eventoId}`),
      ),
    initialData: inicial,
  })
  // Post com exclusão marcada não volta à grade se uma busca chegar nos 6 segundos.
  const pendentes = usePendentesDeExclusao()
  const cronograma = useMemo(
    () => ({ ...doCache, posts: doCache.posts.filter((post) => !pendentes.has(post.id)) }),
    [doCache, pendentes],
  )

  const diaDoEvento = dataISODeInstante(dataDoEvento, timezone)
  const hoje = hojeISO(timezone)

  const meses = useMemo(
    () =>
      cronograma.campanha
        ? gradeDaCampanha(cronograma.campanha.dataInicio, cronograma.campanha.dataFim)
        : [],
    [cronograma.campanha],
  )

  /** Posts agrupados por dia civil, para a grade não varrer a lista por célula. */
  const postsPorDia = useMemo(() => {
    const mapa = new Map<string, PostVisivel[]>()
    for (const post of cronograma.posts) {
      mapa.set(post.dia, [...(mapa.get(post.dia) ?? []), post])
    }
    return mapa
  }, [cronograma.posts])

  const alternarPublicado = useMutation({
    mutationFn: (post: PostVisivel) =>
      atualizar(`/api/posts/${post.id}`, {
        status: post.status === 'publicado' ? 'planejado' : 'publicado',
      }),
    onMutate: async (post) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.cronograma(eventoId) })
      const anterior = clienteDeQuery.getQueryData<Cronograma>(chaves.cronograma(eventoId))
      clienteDeQuery.setQueryData<Cronograma>(chaves.cronograma(eventoId), (atual) =>
        atual
          ? {
              ...atual,
              posts: atual.posts.map((item) =>
                item.id === post.id
                  ? { ...item, status: item.status === 'publicado' ? 'planejado' : 'publicado' }
                  : item,
              ),
            }
          : atual,
      )
      return { anterior }
    },
    onError: (erro, _post, contexto) => {
      if (contexto?.anterior) {
        clienteDeQuery.setQueryData(chaves.cronograma(eventoId), contexto.anterior)
      }
      avisos.falhou('Não consegui marcar o post', mensagemDoErro(erro))
    },
  })

  if (!cronograma.campanha) {
    return (
      <section className="solido mt-5 rounded-[var(--raio-grande)]">
        <Vazio
          icone={<IconeMegafone />}
          titulo="Nenhuma campanha definida"
          descricao="Diga em que janela a divulgação acontece e o calendário aparece aqui, pronto para receber os posts."
          acao={
            podeEditar ? (
              <Botao variante="secundario" onClick={() => setJanelaAberta(true)}>
                Definir a janela
              </Botao>
            ) : null
          }
        />
        {janelaAberta ? (
          <JanelaDaCampanha
            aberto
            eventoId={eventoId}
            campanha={null}
            diaDoEvento={diaDoEvento}
            aoFechar={() => setJanelaAberta(false)}
          />
        ) : null}
      </section>
    )
  }

  const campanha = cronograma.campanha
  const duracao = diferencaEmDias(campanha.dataInicio, campanha.dataFim) + 1
  const diasAteAbrir = diferencaEmDias(hoje, campanha.dataInicio)

  // Mês de abertura: o de hoje se estiver na janela, senão o primeiro da campanha.
  const indicePadrao = Math.max(
    0,
    meses.findIndex((mes) => mes.dias.some((dia) => dia.data === hoje && dia.doMes)),
  )
  const indice = Math.min(indiceDoMes ?? indicePadrao, meses.length - 1)
  const mesDaGrade = meses[indice]
  const publicados = cronograma.posts.filter((post) => post.status === 'publicado').length

  return (
    <section className="solido mt-5 overflow-hidden rounded-[var(--raio-grande)]">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-linha px-5.5 py-5">
        <div className="min-w-0">
          <span className="rotulo">Campanha</span>
          <span className="mt-1.5 flex items-center gap-2">
            <h3 className="text-lg font-semibold text-tinta-forte">{campanha.nome ?? 'Campanha'}</h3>
            {podeEditar ? (
              <button
                type="button"
                onClick={() => setJanelaAberta(true)}
                aria-label="Editar a campanha"
                className="grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-tinta"
              >
                <IconeLapis className="size-3.5" />
              </button>
            ) : null}
          </span>
          <p className="num mt-1 text-xs text-tinta3">
            {formatarDataCurta(campanha.dataInicio)} → {formatarDataCurta(campanha.dataFim)} ·{' '}
            {plural(duracao, 'dia', 'dias')} ·{' '}
            {cronograma.posts.length === 0
              ? 'nenhum post'
              : `${plural(cronograma.posts.length, 'post', 'posts')}, ${publicados} publicado${publicados === 1 ? '' : 's'}`}
          </p>
        </div>

        {podeEditar ? (
          <div className="flex items-center gap-2.5">
            <Botao variante="secundario" tamanho="sm" onClick={() => setJanelaAberta(true)}>
              Ajustar janela
            </Botao>
            <Botao
              variante="primario"
              tamanho="sm"
              disabled={canais.length === 0}
              title={canais.length === 0 ? 'Cadastre um canal de divulgação primeiro' : undefined}
              onClick={() => {
                setPostEmFoco(null)
                setDiaEmFoco(hoje >= campanha.dataInicio && hoje <= campanha.dataFim ? hoje : campanha.dataInicio)
              }}
            >
              <IconeMais className="size-4" />
              Novo post
            </Botao>
          </div>
        ) : null}
      </header>

      {mesDaGrade ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha px-4 py-3">
            <span className="flex items-center gap-1">
              <Botao
                variante="fantasma"
                tamanho="icone-sm"
                aria-label="Mês anterior"
                disabled={indice === 0}
                onClick={() => setIndiceDoMes(indice - 1)}
              >
                <IconeChevron className="size-4 rotate-180" />
              </Botao>
              <span className="min-w-36 px-1 text-center text-sm font-semibold text-tinta-forte">
                {formatarMesAno(mesDaGrade.ano, mesDaGrade.mes)}
              </span>
              <Botao
                variante="fantasma"
                tamanho="icone-sm"
                aria-label="Próximo mês"
                disabled={indice >= meses.length - 1}
                onClick={() => setIndiceDoMes(indice + 1)}
              >
                <IconeChevron className="size-4" />
              </Botao>
            </span>
            <span className="flex items-center gap-4 text-xs text-tinta2">
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="size-3 rounded-[3px] border border-violeta-borda bg-violeta-suave" />
                janela de divulgação
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={cn(
                    'size-3 rounded-[3px] border',
                    eventoCancelado
                      ? 'border-critico-borda bg-critico-suave'
                      : 'border-acento-borda bg-acento-suave',
                  )}
                />
                dia da festa
              </span>
            </span>
            <span className="text-xs text-tinta3">
              {diasAteAbrir > 0
                ? `A janela abre em ${plural(diasAteAbrir, 'dia', 'dias')}. `
                : ''}
              {podeEditar ? 'Passe o mouse num dia para agendar.' : ''}
            </span>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[44rem]">
              <div className="grid grid-cols-7 border-b border-linha bg-afundado">
                {DIAS_DA_SEMANA.map((dia) => (
                  <span key={dia} className="rotulo px-3 py-3">
                    {dia}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {mesDaGrade.dias.map((dia) => (
                  <Celula
                    key={dia.data}
                    dia={dia}
                    posts={postsPorDia.get(dia.data) ?? []}
                    ehHoje={dia.data === hoje}
                    ehDoEvento={dia.data === diaDoEvento}
                    ehAbertura={dia.data === campanha.dataInicio}
                    eventoCancelado={eventoCancelado}
                    diasAteEvento={diasAteOEvento(dia.data, diaDoEvento)}
                    timezone={timezone}
                    podeEditar={podeEditar && canais.length > 0}
                    aoAbrirDia={() => {
                      setPostEmFoco(null)
                      setDiaEmFoco(dia.data)
                    }}
                    aoAbrirPost={(post) => {
                      setPostEmFoco(post)
                      setDiaEmFoco(post.dia)
                    }}
                    aoAlternar={(post) => alternarPublicado.mutate(post)}
                  />
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}

      {diaEmFoco !== null ? (
        <FormularioDePost
          aberto
          campanhaId={campanha.id}
          eventoId={eventoId}
          canais={canais}
          dia={diaEmFoco}
          emEdicao={postEmFoco}
          timezone={timezone}
          aoFechar={() => {
            setDiaEmFoco(null)
            setPostEmFoco(null)
          }}
        />
      ) : null}

      {janelaAberta ? (
        <JanelaDaCampanha
          aberto
          eventoId={eventoId}
          campanha={campanha}
          diaDoEvento={diaDoEvento}
          aoFechar={() => setJanelaAberta(false)}
        />
      ) : null}
    </section>
  )
}

/**
 * Um dia da grade. Na janela, tingido de violeta (o que ainda vai acontecer);
 * o dia da festa, marcado; fora do mês, esmaecido.
 */
function Celula({
  dia,
  posts,
  ehHoje,
  ehDoEvento,
  ehAbertura,
  eventoCancelado,
  diasAteEvento,
  timezone,
  podeEditar,
  aoAbrirDia,
  aoAbrirPost,
  aoAlternar,
}: {
  dia: { data: DataISO; doMes: boolean; naJanela: boolean }
  posts: PostVisivel[]
  ehHoje: boolean
  ehDoEvento: boolean
  ehAbertura: boolean
  eventoCancelado: boolean
  diasAteEvento: number
  timezone: string
  podeEditar: boolean
  aoAbrirDia: () => void
  aoAbrirPost: (post: PostVisivel) => void
  aoAlternar: (post: PostVisivel) => void
}) {
  const numero = Number(dia.data.slice(8, 10))
  const clicavel = podeEditar && dia.naJanela

  return (
    <div
      className={cn(
        'group/celula relative flex min-h-26 flex-col gap-1.5 border-b border-r border-linha-sutil p-3',
        '[&:nth-child(7n)]:border-r-0',
        !dia.doMes && 'bg-black/20',
        dia.naJanela && dia.doMes && 'bg-[rgba(169,139,255,0.06)]',
        ehDoEvento && (eventoCancelado ? 'bg-[rgba(255,77,109,0.08)]' : 'bg-[rgba(188,242,63,0.07)]'),
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            'num text-sm',
            ehHoje || ehDoEvento ? 'font-bold text-tinta-forte' : dia.doMes ? 'font-semibold text-tinta' : 'text-tinta4',
          )}
        >
          {numero}
        </span>
        {dia.naJanela && !ehDoEvento && diasAteEvento > 0 ? (
          <span className="num text-2xs text-tinta3 opacity-0 transition-opacity group-hover/celula:opacity-100">
            −{diasAteEvento}d
          </span>
        ) : null}
      </div>
      {ehAbertura ? <span className="text-2xs font-semibold text-violeta">abre a janela</span> : null}

      {posts.map((post) => (
        <Chip
          key={post.id}
          post={post}
          timezone={timezone}
          podeEditar={podeEditar}
          aoAbrir={() => aoAbrirPost(post)}
          aoAlternar={() => aoAlternar(post)}
        />
      ))}

      {ehDoEvento ? (
        <span
          className={cn(
            'mt-auto inline-flex items-center gap-1.5 self-start rounded-full border px-2.5 py-0.5 text-2xs font-semibold',
            eventoCancelado
              ? 'border-critico-borda bg-critico-suave text-critico'
              : 'border-acento-borda bg-acento-suave text-acento',
          )}
        >
          <span aria-hidden className="size-[5px] rounded-full bg-current" />
          {eventoCancelado ? 'Festa · cancelada' : 'Festa'}
        </span>
      ) : clicavel ? (
        <button
          type="button"
          onClick={aoAbrirDia}
          aria-label={`Adicionar post em ${formatarDataCurta(dia.data)}`}
          className={cn(
            'mt-auto flex items-center justify-center gap-1 self-stretch rounded-[8px] border border-dashed border-acento-borda py-1.5',
            'text-xs font-semibold text-acento opacity-0 transition-opacity duration-[var(--dur-1)]',
            'hover:bg-acento-suave group-hover/celula:opacity-100',
            'focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
          )}
        >
          <IconeMais className="size-3" />
          Post
        </button>
      ) : null}
    </div>
  )
}

/**
 * O post como chip. Publicado fica riscado e apagado: é o que já não pede nada.
 */
function Chip({
  post,
  timezone,
  podeEditar,
  aoAbrir,
  aoAlternar,
}: {
  post: PostVisivel
  timezone: string
  podeEditar: boolean
  aoAbrir: () => void
  aoAlternar: () => void
}) {
  const publicado = post.status === 'publicado'
  const cancelado = post.status === 'cancelado'

  return (
    <span className="flex items-center gap-1">
      <button
        type="button"
        onClick={aoAbrir}
        title={`${post.canalNome} · ${formatarHora(post.dataHora, timezone)}${post.titulo ? ` · ${post.titulo}` : ''}`}
        className={cn(
          'min-w-0 flex-1 truncate rounded-[6px] border px-1.5 py-0.5 text-left text-2xs',
          'transition-colors duration-[var(--dur-1)]',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
          publicado
            ? 'border-linha bg-transparent text-tinta3 line-through'
            : cancelado
              ? 'border-linha bg-transparent text-tinta3 opacity-60'
              : 'border-violeta-borda bg-violeta-suave text-previsto hover:text-tinta-forte',
        )}
      >
        <span className="num mr-1 opacity-70">{formatarHora(post.dataHora, timezone)}</span>
        {post.titulo ?? post.canalNome}
      </button>

      {podeEditar && !cancelado ? (
        <button
          type="button"
          onClick={aoAlternar}
          aria-label={publicado ? 'Marcar como planejado' : 'Marcar como publicado'}
          title={publicado ? 'Marcar como planejado' : 'Marcar como publicado'}
          className={cn(
            'grid size-4 shrink-0 place-items-center rounded-full border text-2xs leading-none',
            'transition-colors duration-[var(--dur-1)]',
            publicado
              ? 'border-acento-borda text-acento'
              : 'border-linha-forte text-tinta3 hover:border-acento-borda hover:text-acento',
          )}
        >
          <span aria-hidden>✓</span>
        </button>
      ) : null}
    </span>
  )
}
