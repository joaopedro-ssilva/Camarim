'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { AreaDeTexto, Campo, Entrada, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { useExclusaoComDesfazer } from '@/components/grades/exclusao-adiada'
import { atualizar, criar, ErroDeRequisicao, mensagemDoErro } from '@/lib/http'
import { utcParaInputLocal, type DataISO } from '@/lib/dates'
import { chaves } from '@/lib/query'
import type { CanalVisivel } from '@/modules/canais/types'
import { ROTULO_STATUS_POST, type StatusPost } from '@/modules/cronograma/schema'
import type { CronogramaDoEvento, PostVisivel } from '@/modules/cronograma/types'

/** Hora padrão de um post novo: fim de tarde, quando o feed anda. */
const HORA_PADRAO = '18:00'

/**
 * Formulário de post — criar e editar são a mesma tela.
 *
 * A data vem do dia clicado na grade e continua editável: clicar no dia 12 e
 * perceber que era o 13 não pode custar fechar e abrir de novo.
 *
 * O horário é **hora local da organização**. O componente só manda o texto
 * `AAAA-MM-DDTHH:mm`; quem converte para UTC é o service, que é o único lado
 * que conhece o fuso com segurança.
 */
export function FormularioDePost({
  aberto,
  aoFechar,
  campanhaId,
  eventoId,
  canais,
  dia,
  emEdicao,
  timezone,
}: {
  aberto: boolean
  aoFechar: () => void
  campanhaId: string
  eventoId: string
  canais: CanalVisivel[]
  /** Dia clicado na grade. */
  dia: DataISO
  /** Presente = edição. Ausente = post novo. */
  emEdicao: PostVisivel | null
  timezone: string
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [canalId, setCanalId] = useState(emEdicao?.canalId ?? canais[0]?.id ?? '')
  const [dataHora, setDataHora] = useState(
    emEdicao ? utcParaInputLocal(emEdicao.dataHora, timezone) : `${dia}T${HORA_PADRAO}`,
  )
  const [titulo, setTitulo] = useState(emEdicao?.titulo ?? '')
  const [observacao, setObservacao] = useState(emEdicao?.observacao ?? '')
  const [status, setStatus] = useState<StatusPost>(emEdicao?.status ?? 'planejado')
  const [erros, setErros] = useState<Record<string, string[]>>({})

  const aoTerminar = async () => {
    await clienteDeQuery.invalidateQueries({ queryKey: chaves.cronograma(eventoId) })
    aoFechar()
  }

  const aoFalhar = (erro: unknown, titulo: string) => {
    if (erro instanceof ErroDeRequisicao && erro.campos) {
      setErros(erro.campos)
      return
    }
    avisos.falhou(titulo, mensagemDoErro(erro))
  }

  const salvar = useMutation({
    mutationFn: () => {
      const corpo = {
        canalId,
        dataHoraLocal: dataHora,
        titulo: titulo.trim() === '' ? null : titulo.trim(),
        observacao: observacao.trim() === '' ? null : observacao.trim(),
      }
      return emEdicao
        ? atualizar<PostVisivel>(`/api/posts/${emEdicao.id}`, { ...corpo, status })
        : criar<PostVisivel>('/api/posts', { ...corpo, campanhaId })
    },
    onSuccess: aoTerminar,
    onError: (erro) => aoFalhar(erro, 'Não consegui salvar o post'),
  })

  // O cache guarda `{ campanha, posts }`: a lente diz onde a lista mora.
  const excluirComDesfazer = useExclusaoComDesfazer<PostVisivel>({
    chave: chaves.cronograma(eventoId),
    url: (id) => `/api/posts/${id}`,
    descrever: (post) => post.titulo ?? `Post em ${post.canalNome}`,
    lente: {
      ler: (dados) => (dados as CronogramaDoEvento | undefined)?.posts ?? [],
      escrever: (dados, posts) => (dados ? { ...(dados as CronogramaDoEvento), posts } : dados),
    },
  })

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={emEdicao ? 'Editar post' : 'Novo post'}
      descricao="Planejamento de divulgação. O sistema não publica nada — ele lembra o que publicar e quando."
      largura="medio"
      rodape={
        <>
          {emEdicao ? (
            <Botao
              variante="perigo"
              onClick={() => {
                excluirComDesfazer(emEdicao.id)
                aoFechar()
              }}
              className="mr-auto"
            >
              Excluir
            </Botao>
          ) : null}
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={() => salvar.mutate()}>
            {emEdicao ? 'Salvar post' : 'Agendar post'}
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault()
          salvar.mutate()
        }}
      >
        <LinhaDeCampos>
          <Campo rotulo="Canal" obrigatorio erro={erros.canalId?.[0]}>
            {(props) => (
              <Selecao
                {...props}
                valor={canalId || null}
                aoMudar={setCanalId}
                opcoes={canais.map((canal) => ({ valor: canal.id, rotulo: canal.nome }))}
                placeholder="Escolher canal"
              />
            )}
          </Campo>

          <Campo
            rotulo="Quando"
            obrigatorio
            ajuda={`Hora de ${timezone}`}
            erro={erros.dataHoraLocal?.[0]}
          >
            {(props) => (
              <Entrada
                {...props}
                type="datetime-local"
                value={dataHora}
                onChange={(evento) => setDataHora(evento.target.value)}
              />
            )}
          </Campo>
        </LinhaDeCampos>

        <Campo rotulo="Título" ajuda="Opcional. Aparece no chip do calendário." erro={erros.titulo?.[0]}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={titulo}
              onChange={(evento) => setTitulo(evento.target.value)}
              placeholder="Anúncio do lineup"
            />
          )}
        </Campo>

        <Campo rotulo="Observação" ajuda="Opcional" erro={erros.observacao?.[0]}>
          {(props) => (
            <AreaDeTexto
              {...props}
              value={observacao}
              onChange={(evento) => setObservacao(evento.target.value)}
              placeholder="Usar o vídeo do ensaio; marcar o DJ"
            />
          )}
        </Campo>

        {emEdicao ? (
          <Campo rotulo="Status" className="sm:max-w-[14rem]">
            {(props) => (
              <Selecao
                {...props}
                valor={status}
                aoMudar={(valor) => setStatus(valor as StatusPost)}
                opcoes={(Object.keys(ROTULO_STATUS_POST) as StatusPost[]).map((chave) => ({
                  valor: chave,
                  rotulo: ROTULO_STATUS_POST[chave],
                }))}
              />
            )}
          </Campo>
        ) : null}

        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
