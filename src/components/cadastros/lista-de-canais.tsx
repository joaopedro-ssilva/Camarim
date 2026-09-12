'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Painel, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Entrada } from '@/components/ui/campo'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CanalVisivel } from '@/modules/canais/types'

/**
 * Canais de post. Cadastro livre: o usuário escreve "Stories", "Close Friends",
 * "lista do WhatsApp". Não há enum fechado nem integração com rede social — o
 * cronograma é calendário de planejamento e não publica nada (seção 1).
 */
export function ListaDeCanais({
  inicial,
  podeEditar,
}: {
  inicial: CanalVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [novo, setNovo] = useState('')
  const [arrastando, setArrastando] = useState<number | null>(null)

  const { data: canais = inicial } = useQuery({
    queryKey: chaves.canais(),
    queryFn: () => buscar<CanalVisivel[]>('/api/canais?incluirInativos=true'),
    initialData: inicial,
  })

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chaves.canais() })
  }

  const adicionar = useMutation({
    mutationFn: (nome: string) => criar<CanalVisivel>('/api/canais', { nome }),
    onSuccess: () => {
      setNovo('')
      invalidar()
    },
    onError: (erro) => avisos.falhou('não consegui criar', mensagemDoErro(erro)),
  })

  /**
   * Uma mutação para os três campos, não três mutações.
   *
   * Nome, @ e telefone são campos da MESMA linha e o PATCH aceita qualquer
   * subconjunto (`atualizarCanal` é todo opcional). Uma mutação por campo
   * triplicaria o tratamento de erro e o invalidate sem nenhum ganho.
   */
  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: Partial<CanalVisivel> }) =>
      atualizar<CanalVisivel>(`/api/canais/${id}`, mudanca),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluido: boolean; desativado: boolean }>(`/api/canais/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativado) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'canal desativado',
          detalhe: 'há posts planejados nele, então saiu da lista mas o histórico continua.',
        })
      }
    },
    onError: (erro) => avisos.falhou('não consegui excluir', mensagemDoErro(erro)),
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/canais/ordem', { ids }),
    onError: (erro) => {
      invalidar()
      avisos.falhou('não consegui reordenar', mensagemDoErro(erro))
    },
  })

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...canais]
    const [movido] = reordenados.splice(arrastando, 1)
    if (movido) reordenados.splice(destino, 0, movido)
    reordenar.mutate(reordenados.map((canal) => canal.id))
    setArrastando(null)
  }

  return (
    <>
      <CabecalhoDePagina
        titulo="Canais de post"
        apoio="Onde a divulgação acontece; usados no cronograma da campanha"
      />

      <div className="px-3 py-4 sm:px-4">
        <Painel
          className="max-w-xl"
          titulo="Canais"
          acao={
            <span className="text-xs text-tinta3">
              {plural(canais.length, 'canal', 'canais')}
            </span>
          }
        >
          {canais.length === 0 ? (
            <Vazio
              titulo="Nenhum canal"
              descricao="Instagram, Stories, TikTok e WhatsApp costumam bastar para começar."
            />
          ) : (
            <ul>
              {canais.map((canal, indice) => (
                <li
                  key={canal.id}
                  draggable={podeEditar}
                  onDragStart={() => setArrastando(indice)}
                  onDragOver={(evento) => evento.preventDefault()}
                  onDrop={() => soltarEm(indice)}
                  className={cn(
                    'group flex items-center gap-2 border-b border-linha px-2 py-1',
                    arrastando === indice && 'opacity-40',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'select-none text-tinta3',
                      podeEditar ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
                    )}
                  >
                    ⠿
                  </span>

                  <CampoInline
                    valor={canal.nome}
                    rotulo={`Renomear o canal ${canal.nome}`}
                    desabilitado={!podeEditar}
                    aoGravar={(nome) => {
                      if (nome) editar.mutate({ id: canal.id, mudanca: { nome } })
                    }}
                    className={cn(
                      'flex-1',
                      canal.ativo ? 'text-tinta' : 'text-tinta3 line-through',
                    )}
                  />

                  {/*
                    O contato do canal: o @ do perfil ou o número que atende.

                    Dois campos, não um "contato" que adivinha o tipo pelo
                    conteúdo. Adivinhar erra em caso real — perfil que começa com
                    número, telefone colado sem símbolo — e o erro é silencioso:
                    o link vai para o lugar errado e ninguém percebe até clicar.

                    Normalmente só um dos dois é preenchido, e é por isso que os
                    dois ficam visíveis vazios: um campo escondido atrás de menu
                    não é descoberto, e o pedido era justamente poder anexar o
                    contato.
                  */}
                  <CampoInline
                    valor={canal.instagram ?? ''}
                    rotulo={`@ do canal ${canal.nome}`}
                    prefixo="@"
                    espaco="perfil"
                    desabilitado={!podeEditar}
                    aoGravar={(instagram) =>
                      editar.mutate({ id: canal.id, mudanca: { instagram: instagram || null } })
                    }
                    className="w-40 shrink-0 text-tinta2"
                  />

                  <CampoInline
                    valor={canal.telefone ?? ''}
                    rotulo={`Telefone do canal ${canal.nome}`}
                    espaco="telefone"
                    desabilitado={!podeEditar}
                    aoGravar={(telefone) =>
                      editar.mutate({ id: canal.id, mudanca: { telefone: telefone || null } })
                    }
                    className="num w-32 shrink-0 text-tinta2"
                  />

                  {canal.emUso > 0 ? (
                    <span className="num shrink-0 text-xs text-tinta3">
                      {plural(canal.emUso, 'post', 'posts')}
                    </span>
                  ) : null}

                  {!canal.ativo ? <Etiqueta tom="apagado">inativo</Etiqueta> : null}

                  {podeEditar ? (
                    <button
                      type="button"
                      onClick={() => excluir.mutate(canal.id)}
                      aria-label={`Excluir ${canal.nome}`}
                      className="shrink-0 px-1.5 text-tinta3 opacity-0 hover:text-negativo group-hover:opacity-100 focus:opacity-100"
                    >
                      ×
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}

          {podeEditar ? (
            <form
              className="flex gap-2 p-2"
              onSubmit={(evento) => {
                evento.preventDefault()
                const nome = novo.trim()
                if (nome) adicionar.mutate(nome)
              }}
            >
              <Entrada
                value={novo}
                onChange={(evento) => setNovo(evento.target.value)}
                placeholder="Novo canal"
                aria-label="Novo canal"
                className="h-8 text-sm"
              />
              <Botao type="submit" tamanho="sm" carregando={adicionar.isPending}>
                Adicionar
              </Botao>
            </form>
          ) : null}
        </Painel>
      </div>
    </>
  )
}

/**
 * Campo que se edita no lugar: grava ao sair, Enter confirma, Esc desfaz.
 *
 * Existe porque a linha de canal tem TRÊS campos com exatamente esse
 * comportamento, e copiar o par onBlur/onKeyDown três vezes é como um deles
 * acaba divergindo em silêncio — o Esc que não volta, o Enter que não fecha.
 *
 * Não grava a cada tecla de propósito: seriam dez PATCH para digitar um @.
 */
function CampoInline({
  valor,
  rotulo,
  prefixo,
  espaco,
  desabilitado,
  aoGravar,
  className,
}: {
  valor: string
  rotulo: string
  /** Símbolo fixo à esquerda, fora do input. O "@" não é parte do dado. */
  prefixo?: string
  espaco?: string
  desabilitado?: boolean
  aoGravar: (valor: string) => void
  className?: string
}) {
  return (
    <span className={cn('flex min-w-0 items-center', className)}>
      {prefixo ? (
        <span aria-hidden className="shrink-0 pl-1.5 text-xs text-tinta3">
          {prefixo}
        </span>
      ) : null}
      <input
        // `key` amarrado ao valor do servidor: depois que a mutação confirma, o
        // defaultValue sozinho não recria o input e o campo mostraria o texto
        // antigo se outra aba tivesse editado.
        key={valor}
        defaultValue={valor}
        aria-label={rotulo}
        placeholder={espaco}
        disabled={desabilitado}
        onBlur={(evento) => {
          const novo = evento.target.value.trim()
          if (novo !== valor) aoGravar(novo)
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Enter') evento.currentTarget.blur()
          if (evento.key === 'Escape') {
            evento.currentTarget.value = valor
            evento.currentTarget.blur()
          }
        }}
        className={cn(
          // Mais alto no celular, denso no desktop: 30px de altura é alvo de
          // ponteiro, não de polegar.
          'min-w-0 flex-1 border border-transparent bg-transparent px-1.5 py-2 sm:py-1',
          'text-sm outline-none placeholder:text-tinta3/60 hover:border-linha focus:border-acento',
        )}
      />
    </span>
  )
}
