'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { IconeChevron } from '@/components/ui/icones'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Modal } from '@/components/ui/modal'
import { dataISODeInstante, formatarDataCurta } from '@/lib/dates'
import { buscar, criar, mensagemDoErro } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { nomeConfere } from '@/modules/eventos/domain/evento'
import type { EventoNaLista } from '@/modules/eventos/types'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'

/**
 * Os eventos arquivados, no fim da lista, fechados por padrão.
 *
 * É o segundo degrau da exclusão: arquivar é o gesto comum e se desfaz; excluir
 * só existe aqui, para o dono, digitando o nome. Dois passos em telas diferentes
 * é o que impede apagar o histórico financeiro de uma festa num clique errado.
 */
export function EventosArquivados({
  inicial,
  timezone,
  podeRestaurar,
  podeExcluir,
}: {
  inicial: EventoNaLista[]
  timezone: string
  podeRestaurar: boolean
  podeExcluir: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [aberta, setAberta] = useState(false)
  const [excluindo, setExcluindo] = useState<EventoNaLista | null>(null)

  const { data: arquivados = inicial } = useQuery({
    queryKey: chaves.eventosArquivados(),
    queryFn: async () =>
      (await buscar<EventoNaListaSerializado[]>('/api/eventos/arquivados')).map(reidratarEvento),
    initialData: inicial,
  })

  function tirarDaLista(id: string) {
    clienteDeQuery.setQueryData<EventoNaLista[]>(chaves.eventosArquivados(), (atual) =>
      (atual ?? []).filter((evento) => evento.id !== id),
    )
  }

  const restaurar = useMutation({
    mutationFn: (evento: EventoNaLista) => criar(`/api/eventos/${evento.id}/arquivar?desfazer=1`, {}),
    onMutate: async (evento) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.eventosArquivados() })
      const anterior = clienteDeQuery.getQueryData<EventoNaLista[]>(chaves.eventosArquivados())
      tirarDaLista(evento.id)
      return { anterior }
    },
    onError: (erro, _evento, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.eventosArquivados(), contexto.anterior)
      avisos.falhou('Não consegui restaurar', mensagemDoErro(erro))
    },
    onSuccess: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.eventos() }),
  })

  if (arquivados.length === 0) return null

  return (
    <section className="solido rounded-[var(--raio-grande)]">
      <button
        type="button"
        aria-expanded={aberta}
        onClick={() => setAberta(!aberta)}
        className="flex w-full items-center justify-between gap-3 rounded-[var(--raio-grande)] px-5 py-4 text-left hover:bg-white/[0.02]"
      >
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-tinta-forte">
            Arquivados · {arquivados.length}
          </span>
          <span className="text-xs text-tinta3">Fora das listas e das somas. Nada foi apagado.</span>
        </span>
        <IconeChevron className={cn('size-4 text-tinta3', aberta ? '-rotate-90' : 'rotate-90')} />
      </button>

      {aberta ? (
        <ul className="border-t border-linha-sutil">
          {arquivados.map((evento) => (
            <li
              key={evento.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha-sutil px-5 py-3 last:border-0"
            >
              <EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="mini" />
              <Link
                href={`/eventos/${evento.id}`}
                className="min-w-0 flex-1 basis-40 truncate text-sm font-semibold text-tinta-forte hover:underline"
              >
                {evento.nome}
              </Link>
              <span className="num text-xs text-tinta3">
                {formatarDataCurta(dataISODeInstante(evento.dataInicio, timezone))}
              </span>
              <span className="ml-auto flex items-center gap-2">
                {podeRestaurar ? (
                  <Botao variante="secundario" tamanho="sm" onClick={() => restaurar.mutate(evento)}>
                    Restaurar
                  </Botao>
                ) : null}
                {podeExcluir ? (
                  <Botao
                    variante="fantasma"
                    tamanho="sm"
                    className="text-critico hover:bg-critico-suave"
                    onClick={() => setExcluindo(evento)}
                  >
                    Excluir de vez
                  </Botao>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {excluindo ? (
        <ModalDeExclusao
          evento={excluindo}
          aoFechar={() => setExcluindo(null)}
          aoExcluir={() => {
            tirarDaLista(excluindo.id)
            setExcluindo(null)
          }}
        />
      ) : null}
    </section>
  )
}

function ModalDeExclusao({
  evento,
  aoFechar,
  aoExcluir,
}: {
  evento: EventoNaLista
  aoFechar: () => void
  aoExcluir: () => void
}) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | undefined>()
  const confere = nomeConfere(nome, evento.nome)

  const excluir = useMutation({
    mutationFn: () => criar(`/api/eventos/${evento.id}/excluir`, { nome }),
    onSuccess: aoExcluir,
    onError: (falha) => setErro(mensagemDoErro(falha)),
  })

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Excluir de vez?"
      descricao={`${evento.nome} sai do sistema, e isto não tem volta.`}
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Manter arquivado
          </Botao>
          <Botao
            variante="perigo"
            disabled={!confere}
            carregando={excluir.isPending}
            onClick={() => excluir.mutate()}
          >
            Excluir evento
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <ul className="flex list-disc flex-col gap-1 pl-4 text-sm leading-relaxed text-tinta2">
          <li>
            Vão junto: {plural(evento.totalDeCustos, 'custo', 'custos')},{' '}
            {plural(evento.totalDeReceitas, 'receita', 'receitas')}, os pagamentos e a divulgação.
          </li>
          <li>O que a festa moveu no estoque continua no saldo.</li>
          <li>
            Quer guardar os números?{' '}
            <a
              href={`/api/eventos/${evento.id}/exportar`}
              download
              className="font-semibold text-acento underline underline-offset-2"
            >
              Baixe o CSV antes
            </a>
            .
          </li>
        </ul>
        <Campo rotulo="Digite o nome do evento para confirmar" erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              autoComplete="off"
              placeholder={evento.nome}
              value={nome}
              onChange={(entrada) => {
                setNome(entrada.target.value)
                setErro(undefined)
              }}
            />
          )}
        </Campo>
      </div>
    </Modal>
  )
}
