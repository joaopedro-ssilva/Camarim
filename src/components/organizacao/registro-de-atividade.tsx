'use client'

import { Fragment, useMemo, useState } from 'react'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { Painel, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeEscudo } from '@/components/ui/icones'
import { Selecao } from '@/components/ui/selecao'
import { dataISODeInstante, formatarDataCurta, formatarHora, hojeISO, somarDias } from '@/lib/dates'
import { buscar } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, iniciais, plural } from '@/lib/ui'
import {
  agruparPorTransacao,
  descrever,
  nomeDoAutor,
  type Descricao,
} from '@/modules/auditoria/domain/descrever'
import type {
  ItemDeAtividade,
  OpcoesDeFiltro,
  PaginaDeAtividade,
} from '@/modules/auditoria/types'

const TODOS = 'todos'

/**
 * A lista do registro de atividade, do mais novo para o mais antigo, por dia.
 *
 * Filtro é estado local (seção 7): trocar de pessoa ou de evento busca a
 * primeira página daquele recorte e mantém a lista anterior na tela enquanto
 * isso, sem esqueleto. A página sem filtro chega pronta do servidor.
 *
 * O que aconteceu na MESMA transação vira uma linha só — duplicar um evento
 * grava o evento e todos os custos, e quem lê quer ver "duplicou", não trinta
 * linhas de "criou o custo".
 */
export function RegistroDeAtividade({
  inicial,
  opcoes,
  timezone,
}: {
  inicial: PaginaDeAtividade
  opcoes: OpcoesDeFiltro
  timezone: string
}) {
  const [usuarioId, setUsuarioId] = useState(TODOS)
  const [eventoId, setEventoId] = useState(TODOS)
  const filtro = {
    usuarioId: usuarioId === TODOS ? undefined : usuarioId,
    eventoId: eventoId === TODOS ? undefined : eventoId,
  }
  const semFiltro = !filtro.usuarioId && !filtro.eventoId

  const consulta = useInfiniteQuery({
    queryKey: chaves.atividade(filtro),
    queryFn: ({ pageParam, signal }) => {
      const parametros = new URLSearchParams()
      if (pageParam) parametros.set('cursor', pageParam)
      if (filtro.usuarioId) parametros.set('usuarioId', filtro.usuarioId)
      if (filtro.eventoId) parametros.set('eventoId', filtro.eventoId)
      return buscar<PaginaDeAtividade>(`/api/atividade?${parametros}`, signal)
    },
    initialPageParam: null as string | null,
    getNextPageParam: (pagina) => pagina.cursor,
    initialData: semFiltro ? { pages: [inicial], pageParams: [null] } : undefined,
    placeholderData: keepPreviousData,
  })

  const paginas = useMemo(() => consulta.data?.pages ?? [inicial], [consulta.data, inicial])
  const itens = useMemo(() => paginas.flatMap((pagina) => pagina.itens), [paginas])
  const nomes = useMemo(
    () => Object.assign({}, ...paginas.map((pagina) => pagina.nomes)) as Record<string, string>,
    [paginas],
  )

  const dias = useMemo(() => {
    const hoje = hojeISO(timezone)
    const ontem = somarDias(hoje, -1)
    const porDia: Array<{ dia: string; titulo: string; grupos: ReturnType<typeof agruparPorTransacao<ItemDeAtividade>> }> = []
    for (const grupo of agruparPorTransacao(itens)) {
      const dia = dataISODeInstante(new Date(grupo.principal.em), timezone)
      let atual = porDia.at(-1)
      if (!atual || atual.dia !== dia) {
        const titulo = dia === hoje ? 'Hoje' : dia === ontem ? 'Ontem' : formatarDataCurta(dia)
        atual = { dia, titulo, grupos: [] }
        porDia.push(atual)
      }
      atual.grupos.push(grupo)
    }
    return porDia
  }, [itens, timezone])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:w-64">
          <Selecao
            aria-label="Filtrar por pessoa"
            valor={usuarioId}
            aoMudar={setUsuarioId}
            opcoes={[
              { valor: TODOS, rotulo: 'Todas as pessoas' },
              ...opcoes.pessoas.map((p) => ({ valor: p.id, rotulo: p.nome })),
            ]}
          />
        </div>
        <div className="sm:w-72">
          <Selecao
            aria-label="Filtrar por evento"
            valor={eventoId}
            aoMudar={setEventoId}
            opcoes={[
              { valor: TODOS, rotulo: 'Todos os eventos' },
              ...opcoes.eventos.map((e) => ({ valor: e.id, rotulo: e.nome })),
            ]}
          />
        </div>
      </div>

      <Painel className={cn(consulta.isPlaceholderData && 'opacity-60 transition-opacity')}>
        {itens.length === 0 ? (
          <Vazio
            icone={<IconeEscudo />}
            titulo={semFiltro ? 'Nada registrado ainda' : 'Nada com esse filtro'}
            descricao={
              semFiltro
                ? 'Toda criação, alteração e exclusão feita daqui em diante aparece aqui, com quem fez e quando.'
                : 'Ninguém mexeu nisso desde que o registro começou. Troque a pessoa ou o evento.'
            }
          />
        ) : (
          <ol>
            {dias.map(({ dia, titulo, grupos }) => (
              <Fragment key={dia}>
                <li className="rotulo border-b border-linha bg-white/[0.015] px-6 py-2.5">{titulo}</li>
                {grupos.map((grupo) => (
                  <LinhaDeAtividade
                    key={grupo.principal.id}
                    item={grupo.principal}
                    junto={grupo.junto}
                    nomes={nomes}
                    timezone={timezone}
                  />
                ))}
              </Fragment>
            ))}
          </ol>
        )}
      </Painel>

      {consulta.hasNextPage ? (
        <div className="flex justify-center">
          <Botao
            onClick={() => consulta.fetchNextPage()}
            carregando={consulta.isFetchingNextPage}
          >
            Carregar mais antigos
          </Botao>
        </div>
      ) : null}
    </div>
  )
}

function LinhaDeAtividade({
  item,
  junto,
  nomes,
  timezone,
}: {
  item: ItemDeAtividade
  junto: ItemDeAtividade[]
  nomes: Record<string, string>
  timezone: string
}) {
  const [aberto, setAberto] = useState(false)
  const autor = nomeDoAutor(item.usuarioId, item.usuarioNome)
  const descricao = descrever(item, { timezone, nomes })
  const mostraEvento = item.eventoNome && item.tabela !== 'evento'

  return (
    <li className="flex gap-4 border-b border-linha-sutil px-6 py-4 last:border-0">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-2xs font-semibold text-tinta"
      >
        {item.usuarioId ? iniciais(autor) : '—'}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <p className="min-w-0 text-sm leading-snug text-tinta2">
            <span className="font-semibold text-tinta-forte">{autor}</span>{' '}
            <Frase descricao={descricao} />
            {mostraEvento ? (
              <>
                {' '}em <span className="text-tinta">{item.eventoNome}</span>
              </>
            ) : null}
          </p>
          <time dateTime={item.em} className="num shrink-0 text-xs text-tinta3">
            {formatarHora(new Date(item.em), timezone)}
          </time>
        </div>

        <ListaDeMudancas descricao={descricao} />

        {junto.length > 0 ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setAberto((valor) => !valor)}
              aria-expanded={aberto}
              className="alvo-de-toque self-start text-xs font-semibold text-tinta3 transition-colors hover:text-tinta"
            >
              {aberto ? 'Esconder' : `e mais ${plural(junto.length, 'alteração', 'alterações')} junto`}
            </button>
            {aberto ? (
              <ul className="flex flex-col gap-2 border-l border-linha-forte pl-4">
                {junto.map((outro) => {
                  const outra = descrever(outro, { timezone, nomes })
                  return (
                    <li key={outro.id} className="flex flex-col gap-1 text-xs text-tinta2">
                      <span>
                        <Frase descricao={outra} />
                      </span>
                      <ListaDeMudancas descricao={outra} />
                    </li>
                  )
                })}
              </ul>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}

function Frase({ descricao }: { descricao: Descricao }) {
  return (
    <>
      {descricao.frase}
      {descricao.alvo ? (
        <>
          {' '}
          <span className="font-medium text-tinta-forte">{descricao.alvo}</span>
        </>
      ) : null}
    </>
  )
}

/** "Valor final: R$ 2.000,00 → R$ 2.400,00". O antigo apagado, o novo legível. */
function ListaDeMudancas({ descricao }: { descricao: Descricao }) {
  if (descricao.mudancas.length === 0) return null
  return (
    <dl className="flex flex-col gap-0.5 text-xs">
      {descricao.mudancas.map((mudanca) => (
        <div key={mudanca.campo} className="flex flex-wrap gap-x-1.5">
          <dt className="text-tinta3">{mudanca.campo}:</dt>
          <dd className="num flex flex-wrap items-baseline gap-x-1.5">
            {mudanca.antes !== null ? (
              <span className={cn(mudanca.depois !== null ? 'text-tinta3 line-through' : 'text-tinta')}>
                {mudanca.antes}
              </span>
            ) : null}
            {mudanca.antes !== null && mudanca.depois !== null ? (
              <span aria-label="mudou para" className="text-tinta3">
                →
              </span>
            ) : null}
            {mudanca.depois !== null ? <span className="text-tinta">{mudanca.depois}</span> : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
