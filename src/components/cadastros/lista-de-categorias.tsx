'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Painel, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Entrada } from '@/components/ui/campo'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { NaturezaCategoria } from '@/modules/categorias/schema'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import { SeletorDeCor } from '@/components/ui/seletor-de-cor'
import type { CorDeIdentidade } from '@/lib/cores'

/**
 * Categorias de custo e de receita, em duas colunas.
 *
 * Categoria em uso não é excluída: vira inativa (ver categoria.service). Apagar
 * a classificação de custos históricos mudaria relatório de evento já fechado,
 * e relatório que muda sozinho destrói a confiança no produto.
 */
export function ListaDeCategorias({
  inicial,
  podeEditar,
}: {
  inicial: CategoriaVisivel[]
  podeEditar: boolean
}) {
  const { data: categorias = inicial } = useQuery({
    queryKey: chaves.categorias(),
    queryFn: () => buscar<CategoriaVisivel[]>('/api/categorias?incluirInativas=true'),
    initialData: inicial,
  })

  const deCusto = useMemo(
    () => categorias.filter((categoria) => categoria.natureza === 'custo'),
    [categorias],
  )
  const deReceita = useMemo(
    () => categorias.filter((categoria) => categoria.natureza === 'receita'),
    [categorias],
  )

  return (
    <>
      <CabecalhoDePagina
        titulo="Categorias"
        apoio="Classificam custo e receita em todo evento; arraste para reordenar"
      />
      <div className="grid gap-4 px-3 py-4 sm:px-4 lg:grid-cols-2">
        <ColunaDeCategorias
          natureza="custo"
          titulo="Custo"
          categorias={deCusto}
          podeEditar={podeEditar}
        />
        <ColunaDeCategorias
          natureza="receita"
          titulo="Receita"
          categorias={deReceita}
          podeEditar={podeEditar}
        />
      </div>
    </>
  )
}

function ColunaDeCategorias({
  natureza,
  titulo,
  categorias,
  podeEditar,
}: {
  natureza: NaturezaCategoria
  titulo: string
  categorias: CategoriaVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [novo, setNovo] = useState('')
  const [arrastando, setArrastando] = useState<number | null>(null)

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chaves.categorias() })
  }

  const adicionar = useMutation({
    mutationFn: (nome: string) => criar<CategoriaVisivel>('/api/categorias', { nome, natureza }),
    onSuccess: () => {
      setNovo('')
      invalidar()
    },
    onError: (erro) => avisos.falhou('não consegui criar', mensagemDoErro(erro)),
  })

  const renomear = useMutation({
    mutationFn: ({ id, nome }: { id: string; nome: string }) =>
      atualizar<CategoriaVisivel>(`/api/categorias/${id}`, { nome }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui renomear', mensagemDoErro(erro)),
  })

  /**
   * A marca de bilheteria, que só existe em categoria de receita.
   *
   * Fica aqui, no cadastro, e não em cada linha lançada: é propriedade da
   * categoria. Marcar uma vez resolve todas as receitas daquela categoria, e
   * foi o que tirou uma coluna da grade.
   */
  const alternarBilheteria = useMutation({
    mutationFn: ({ id, ehBilheteria }: { id: string; ehBilheteria: boolean }) =>
      atualizar<CategoriaVisivel>(`/api/categorias/${id}`, { ehBilheteria }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui salvar', mensagemDoErro(erro)),
  })

  const trocarCor = useMutation({
    mutationFn: ({ id, cor }: { id: string; cor: CorDeIdentidade }) =>
      atualizar<CategoriaVisivel>(`/api/categorias/${id}`, { cor }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui trocar a cor', mensagemDoErro(erro)),
  })

  const alternarAtivo = useMutation({
    mutationFn: ({ id, ativo }: { id: string; ativo: boolean }) =>
      atualizar<CategoriaVisivel>(`/api/categorias/${id}`, { ativo }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui alterar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluida: boolean; desativada: boolean }>(`/api/categorias/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativada) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'categoria desativada',
          detalhe: 'ela está em uso, então saiu das listas mas continua nomeando o que já existe.',
        })
      }
    },
    onError: (erro) => avisos.falhou('não consegui excluir', mensagemDoErro(erro)),
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/categorias/ordem', { natureza, ids }),
    onError: (erro) => {
      invalidar()
      avisos.falhou('não consegui reordenar', mensagemDoErro(erro))
    },
  })

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenadas = [...categorias]
    const [movida] = reordenadas.splice(arrastando, 1)
    if (movida) reordenadas.splice(destino, 0, movida)
    reordenar.mutate(reordenadas.map((categoria) => categoria.id))
    setArrastando(null)
  }

  return (
    <Painel titulo={titulo} acao={<span className="text-xs text-tinta3">{plural(categorias.length, 'categoria', 'categorias')}</span>}>
      {categorias.length === 0 ? (
        <Vazio titulo="Nenhuma categoria" descricao="Crie a primeira no campo abaixo." />
      ) : (
        <ul>
          {categorias.map((categoria, indice) => (
            <li
              key={categoria.id}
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

              <SeletorDeCor
                nome={categoria.nome}
                cor={categoria.cor}
                desabilitado={!podeEditar}
                aoEscolher={(cor) => trocarCor.mutate({ id: categoria.id, cor })}
              />

              <input
                defaultValue={categoria.nome}
                aria-label={`Renomear a categoria ${categoria.nome}`}
                disabled={!podeEditar}
                onBlur={(evento) => {
                  const nome = evento.target.value.trim()
                  if (nome && nome !== categoria.nome) renomear.mutate({ id: categoria.id, nome })
                }}
                onKeyDown={(evento) => {
                  if (evento.key === 'Enter') evento.currentTarget.blur()
                  if (evento.key === 'Escape') {
                    evento.currentTarget.value = categoria.nome
                    evento.currentTarget.blur()
                  }
                }}
                className={cn(
                  // Mais alto no celular, denso no desktop: 30px de altura é alvo de
                    // ponteiro, não de polegar.
                    'min-w-0 flex-1 border border-transparent bg-transparent px-1.5 py-2 sm:py-1',
                  'text-sm outline-none hover:border-linha focus:border-acento',
                  categoria.ativo ? 'text-tinta' : 'text-tinta3 line-through',
                )}
              />

              {/*
                Só em receita, e sempre visível quando marcada.

                Sempre visível porque ela MUDA CONTA: define o que entra no
                ticket médio e o que escala com lotação no ponto de equilíbrio.
                Escondida atrás de hover, o usuário veria o ticket médio mudar
                sem descobrir por quê — e número que muda por motivo invisível é
                número em que ninguém confia.

                Em categoria de custo o controle não aparece: lá o campo existe
                no banco mas não significa nada.
              */}
              {natureza === 'receita' ? (
                <label
                  className={cn(
                    'alvo-de-toque flex shrink-0 items-center gap-1.5 whitespace-nowrap',
                    'text-2xs transition-opacity',
                    categoria.ehBilheteria
                      ? 'text-tinta2'
                      : 'text-tinta3 opacity-0 group-hover:opacity-100 focus-within:opacity-100',
                  )}
                  title="Entra no ticket médio e escala com a lotação no ponto de equilíbrio"
                >
                  <input
                    type="checkbox"
                    checked={categoria.ehBilheteria}
                    disabled={!podeEditar}
                    onChange={(evento) =>
                      alternarBilheteria.mutate({
                        id: categoria.id,
                        ehBilheteria: evento.target.checked,
                      })
                    }
                    className="size-3.5 accent-[var(--acento)]"
                  />
                  Bilheteria
                </label>
              ) : null}

              {categoria.emUso > 0 ? (
                <span className="num shrink-0 text-xs text-tinta3">{categoria.emUso}</span>
              ) : null}

              {!categoria.ativo ? <Etiqueta tom="apagado">inativa</Etiqueta> : null}

              {podeEditar ? (
                <span className="flex shrink-0 gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
                  <button
                    type="button"
                    onClick={() =>
                      alternarAtivo.mutate({ id: categoria.id, ativo: !categoria.ativo })
                    }
                    className="alvo-de-toque px-1.5 text-xs text-tinta3 hover:text-tinta"
                    title={categoria.ativo ? 'desativar' : 'reativar'}
                  >
                    {categoria.ativo ? 'desativar' : 'reativar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => excluir.mutate(categoria.id)}
                    aria-label={`Excluir ${categoria.nome}`}
                    className="alvo-de-toque px-1.5 text-tinta3 hover:text-negativo"
                  >
                    ×
                  </button>
                </span>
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
            placeholder={`Nova categoria de ${titulo.toLocaleLowerCase('pt-BR')}`}
            aria-label={`Nova categoria de ${titulo}`}
            className="h-8 text-sm"
          />
          <Botao type="submit" tamanho="sm" carregando={adicionar.isPending}>
            Adicionar
          </Botao>
        </form>
      ) : null}
    </Painel>
  )
}
