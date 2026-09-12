'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeMais } from '@/components/ui/icones'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, mensagemDoErro } from '@/lib/http'
import {
  dataISODeInstante,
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
import { FormularioDePost } from './formulario-de-post'
import { JanelaDaCampanha } from './janela-da-campanha'

/**
 * Cronograma de divulgação (fase 9).
 *
 * Calendário desenhado à mão, como a especificação exige: uma grade de sete
 * colunas gerada a partir do domingo, com os dias fora da janela esmaecidos e
 * os posts como chips no dia. Nenhuma biblioteca de calendário — o que este
 * produto precisa é uma grade com chips, não um motor de agendamento.
 *
 * Toda a geometria vem de `domain/calendario`, que é puro e testado. Este
 * componente só desenha e trata clique.
 *
 * A campanha não existe até alguém definir a janela. Uma campanha implícita, do
 * dia da criação até a festa, encheria a tela de dias vazios que ninguém pediu.
 */
export function CronogramaDoEvento({
  eventoId,
  dataDoEvento,
  inicial,
  canais,
  timezone,
  podeEditar,
}: {
  eventoId: string
  /** Instante de início do evento; a régua de "faltam N dias" sai dele. */
  dataDoEvento: Date
  inicial: Cronograma
  canais: CanalVisivel[]
  timezone: string
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [janelaAberta, setJanelaAberta] = useState(false)
  const [postEmFoco, setPostEmFoco] = useState<PostVisivel | null>(null)
  const [diaEmFoco, setDiaEmFoco] = useState<DataISO | null>(null)

  const { data: cronograma = inicial } = useQuery({
    queryKey: chaves.cronograma(eventoId),
    queryFn: async () =>
      reidratarCronograma(
        await buscar<CronogramaSerializado>(`/api/cronograma?eventoId=${eventoId}`),
      ),
    initialData: inicial,
  })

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
                  ? {
                      ...item,
                      status: item.status === 'publicado' ? 'planejado' : 'publicado',
                    }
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
      <>
        <Vazio
          titulo="Nenhuma campanha definida"
          descricao="Diga em que janela a divulgação acontece e o calendário aparece aqui, pronto para receber os posts."
          acao={
            podeEditar ? (
              <Botao variante="primario" onClick={() => setJanelaAberta(true)}>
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
      </>
    )
  }

  const publicados = cronograma.posts.filter((post) => post.status === 'publicado').length

  return (
    <div className="py-5">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-tinta">
            {cronograma.campanha.nome ?? 'Campanha'}
          </h3>
          <p className="num mt-0.5 text-xs text-tinta3">
            {formatarDataCurta(cronograma.campanha.dataInicio)}
            <span aria-hidden className="mx-1.5 text-tinta3/60">
              —
            </span>
            {formatarDataCurta(cronograma.campanha.dataFim)}
            <span aria-hidden className="mx-1.5 text-tinta3/50">
              ·
            </span>
            {cronograma.posts.length === 0
              ? 'Nenhum post'
              : `${plural(cronograma.posts.length, 'post', 'posts')}, ${publicados} publicado${publicados === 1 ? '' : 's'}`}
          </p>
        </div>

        {podeEditar ? (
          <div className="flex items-center gap-2">
            <Botao variante="fantasma" tamanho="sm" onClick={() => setJanelaAberta(true)}>
              Ajustar janela
            </Botao>
            <Botao
              variante="secundario"
              tamanho="sm"
              onClick={() => {
                setPostEmFoco(null)
                setDiaEmFoco(cronograma.campanha?.dataInicio ?? null)
              }}
            >
              <IconeMais className="size-4" />
              Novo post
            </Botao>
          </div>
        ) : null}
      </header>

      <div className="flex flex-col gap-6">
        {meses.map((mesDaGrade) => (
          <section key={`${mesDaGrade.ano}-${mesDaGrade.mes}`}>
            <h4 className="mb-2 text-xs font-medium text-tinta2">
              {formatarMesAno(mesDaGrade.ano, mesDaGrade.mes)}
            </h4>

            <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha">
              <div className="grid grid-cols-7 border-b border-linha bg-afundado">
                {DIAS_DA_SEMANA.map((dia) => (
                  <span
                    key={dia}
                    className="px-2 py-1.5 text-center text-2xs uppercase tracking-[0.11em] text-tinta3"
                  >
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
                    diasAteEvento={diasAteOEvento(dia.data, diaDoEvento)}
                    timezone={timezone}
                    podeEditar={podeEditar}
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
          </section>
        ))}
      </div>

      {diaEmFoco !== null ? (
        <FormularioDePost
          aberto
          campanhaId={cronograma.campanha.id}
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
          campanha={cronograma.campanha}
          diaDoEvento={diaDoEvento}
          aoFechar={() => setJanelaAberta(false)}
        />
      ) : null}
    </div>
  )
}

/**
 * Um dia da grade.
 *
 * O dia da festa ganha o acento e uma etiqueta: numa grade de 35 células
 * iguais, achar a data do evento sem marcação custa segundos toda vez. Dias
 * fora da janela ficam esmaecidos e não aceitam clique — a especificação pede
 * exatamente isso.
 */
function Celula({
  dia,
  posts,
  ehHoje,
  ehDoEvento,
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
        'group/celula relative flex min-h-[5.5rem] flex-col gap-1 border-b border-r border-linha-sutil p-1.5',
        '[&:nth-child(7n)]:border-r-0',
        !dia.doMes && 'bg-afundado/40',
        !dia.naJanela && 'opacity-40',
        ehDoEvento && 'bg-acento-suave',
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span
          className={cn(
            'num text-2xs',
            ehDoEvento
              ? 'font-semibold text-acento'
              : ehHoje
                ? 'font-semibold text-tinta'
                : dia.doMes
                  ? 'text-tinta2'
                  : 'text-tinta3',
          )}
        >
          {numero}
        </span>
        {ehDoEvento ? (
          <span className="text-2xs font-medium text-acento">Festa</span>
        ) : dia.naJanela && diasAteEvento > 0 ? (
          <span className="num text-2xs text-tinta3 opacity-0 transition-opacity group-hover/celula:opacity-100">
            −{diasAteEvento}d
          </span>
        ) : null}
      </div>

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

      {clicavel ? (
        <button
          type="button"
          onClick={aoAbrirDia}
          aria-label={`Adicionar post em ${formatarDataCurta(dia.data)}`}
          className={cn(
            'mt-auto self-stretch rounded-[var(--raio-pequeno)] py-0.5 text-center text-2xs',
            'text-tinta3 opacity-0 transition-opacity duration-[var(--dur-1)]',
            'hover:bg-realce hover:text-tinta group-hover/celula:opacity-100',
            'focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
          )}
        >
          + post
        </button>
      ) : null}
    </div>
  )
}

/**
 * O post como chip.
 *
 * Publicado fica riscado e apagado, não verde: o acento marca ação, e um post
 * já publicado é justamente o que não pede mais nada (regra 1 da seção 8).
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
          'min-w-0 flex-1 truncate rounded-[var(--raio-pequeno)] px-1.5 py-0.5 text-left text-2xs',
          'border transition-colors duration-[var(--dur-1)]',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
          publicado
            ? 'border-linha bg-transparent text-tinta3 line-through'
            : cancelado
              ? 'border-linha bg-transparent text-tinta3 opacity-60'
              : 'border-linha-forte bg-realce text-tinta2 hover:border-acento hover:text-tinta',
        )}
      >
        <span className="num mr-1 text-tinta3">{formatarHora(post.dataHora, timezone)}</span>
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
            'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
            publicado
              ? 'border-pronto/50 text-pronto'
              : 'border-linha-forte text-tinta3 hover:border-pronto/50 hover:text-pronto',
          )}
        >
          <span aria-hidden>✓</span>
        </button>
      ) : null}
    </span>
  )
}

