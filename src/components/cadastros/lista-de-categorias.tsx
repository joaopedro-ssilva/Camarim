'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { IconeEtiqueta, IconeIngresso, IconeMais } from '@/components/ui/icones'
import { Interruptor } from '@/components/ui/interruptor'
import { IconeReticencias, Menu, type ItemDeMenu } from '@/components/ui/menu'
import { Modal } from '@/components/ui/modal'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { SeletorDeCor, SeletorDeCorEmLinha } from '@/components/ui/seletor-de-cor'
import { useAvisos } from '@/components/ui/avisos'
import { CLASSES_DA_COR, corDeIdentidade, type CorDeIdentidade } from '@/lib/cores'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { razaoEmBps, somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import {
  ROTULO_USO,
  USOS_CATEGORIA,
  type NaturezaCategoria,
  type UsoCategoria,
} from '@/modules/categorias/schema'
import { APURADO } from '@/modules/relatorios/domain/cenario'
import type { CategoriaVisivel } from '@/modules/categorias/types'

export interface EmAbertoDaCategoria {
  contas: number
  centavos: number
}

/** Tom do chip de uso: evento neutro, fixo âmbar, os dois em violeta (design). */
const TOM_DO_USO: Record<UsoCategoria, 'neutro' | 'atencao' | 'lilas'> = {
  evento: 'neutro',
  fixo: 'atencao',
  ambos: 'lilas',
}

/**
 * Categorias (design system, tela Categorias): custo e receita lado a lado.
 *
 * Custos mostram o que se DEVE em cada uma (contas em aberto); receitas, o que
 * ENTROU no mês. Cada painel abre com uma barra empilhada na cor de identidade
 * das categorias — a composição se lê antes da tabela.
 *
 * Categoria em uso não é excluída: vira inativa (ver categoria.service). Apagar
 * a classificação de custos históricos mudaria relatório de evento já fechado.
 */
export function ListaDeCategorias({
  inicial,
  podeEditar,
  emAbertoPorCategoria,
  recebidoPorCategoria,
  nomeDoMes,
}: {
  inicial: CategoriaVisivel[]
  podeEditar: boolean
  emAbertoPorCategoria: Record<string, EmAbertoDaCategoria>
  recebidoPorCategoria: Record<string, number>
  /** "setembro" — o mês a que o recebido se refere. */
  nomeDoMes: string
}) {
  const [criando, setCriando] = useState(false)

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

  const totalEmAberto = somarLista(Object.values(emAbertoPorCategoria).map((item) => item.centavos))
  const contasEmAberto = Object.values(emAbertoPorCategoria).reduce(
    (soma, item) => soma + item.contas,
    0,
  )
  const totalRecebido = somarLista(Object.values(recebidoPorCategoria))

  return (
    <Rota className="sm:pt-6">
      <CabecalhoDePagina
        titulo="Categorias"
        apoio={`${plural(categorias.length, 'categoria', 'categorias')} · classificam cada conta e cada receita`}
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={() => setCriando(true)}>
              <IconeMais className="size-4" />
              Nova categoria
            </Botao>
          ) : null
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <PainelDeCategorias
          natureza="custo"
          titulo="Custos"
          resumo={
            <>
              {plural(contasEmAberto, 'conta em aberto', 'contas em aberto')} ·{' '}
              <Valor centavos={totalEmAberto} className="font-semibold text-critico" />
            </>
          }
          categorias={deCusto}
          valorDe={(categoria) => emAbertoPorCategoria[categoria.id]?.centavos ?? 0}
          podeEditar={podeEditar}
          emAberto={emAbertoPorCategoria}
        />
        <PainelDeCategorias
          natureza="receita"
          titulo="Receitas"
          resumo={
            <>
              apurado em {nomeDoMes} ·{' '}
              <Valor centavos={totalRecebido} lucro className="font-semibold" />
            </>
          }
          categorias={deReceita}
          valorDe={(categoria) => recebidoPorCategoria[categoria.id] ?? 0}
          podeEditar={podeEditar}
          rodape="Receitas só entram aqui quando o evento é apurado. O que ainda é previsão fica no orçamento de cada evento."
          totalRecebido={totalRecebido}
        />
      </div>

      {criando ? <FormularioDeCategoria aoFechar={() => setCriando(false)} /> : null}
    </Rota>
  )
}

function PainelDeCategorias({
  natureza,
  titulo,
  resumo,
  categorias,
  valorDe,
  podeEditar,
  rodape,
  emAberto,
  totalRecebido = 0,
}: {
  natureza: NaturezaCategoria
  titulo: string
  resumo: React.ReactNode
  categorias: CategoriaVisivel[]
  valorDe: (categoria: CategoriaVisivel) => number
  podeEditar: boolean
  rodape?: string
  emAberto?: Record<string, EmAbertoDaCategoria>
  totalRecebido?: number
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [arrastando, setArrastando] = useState<number | null>(null)

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chaves.categorias() })
  }

  const alterar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: Record<string, unknown> }) =>
      atualizar<CategoriaVisivel>(`/api/categorias/${id}`, mudanca),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('Não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluida: boolean; desativada: boolean }>(`/api/categorias/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativada) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'Categoria desativada',
          detalhe: 'Ela está em uso, então saiu das listas mas continua nomeando o que já existe.',
        })
      }
    },
    onError: (erro) => avisos.falhou('Não consegui excluir', mensagemDoErro(erro)),
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/categorias/ordem', { natureza, ids }),
    onError: (erro) => {
      invalidar()
      avisos.falhou('Não consegui reordenar', mensagemDoErro(erro))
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

  const total = somarLista(categorias.map(valorDe))
  const composicao = categorias.filter((categoria) => valorDe(categoria) > 0)

  function itensDoMenu(categoria: CategoriaVisivel): ItemDeMenu[] {
    const itens: ItemDeMenu[] = []
    if (natureza === 'custo') {
      for (const uso of USOS_CATEGORIA) {
        itens.push({
          rotulo: `Usar em: ${ROTULO_USO[uso]}${categoria.uso === uso ? ' ✓' : ''}`,
          aoEscolher: () => alterar.mutate({ id: categoria.id, mudanca: { uso } }),
          desabilitado: !podeEditar || categoria.uso === uso,
        })
      }
    } else {
      itens.push({
        rotulo: categoria.ehBilheteria ? 'Deixar de ser bilheteria' : 'Marcar como bilheteria',
        aoEscolher: () =>
          alterar.mutate({ id: categoria.id, mudanca: { ehBilheteria: !categoria.ehBilheteria } }),
        desabilitado: !podeEditar,
      })
    }
    itens.push(
      {
        rotulo: categoria.ativo ? 'Desativar' : 'Reativar',
        aoEscolher: () => alterar.mutate({ id: categoria.id, mudanca: { ativo: !categoria.ativo } }),
        desabilitado: !podeEditar,
      },
      {
        rotulo: 'Excluir',
        aoEscolher: () => excluir.mutate(categoria.id),
        perigo: true,
        desabilitado: !podeEditar,
      },
    )
    return itens
  }

  return (
    <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
      <header className="flex flex-col gap-4 px-5.5 pb-5 pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold text-tinta-forte">{titulo}</h2>
          <span className="text-xs text-tinta3">{resumo}</span>
        </div>
        <span className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.05]">
          {composicao.map((categoria) => (
            <span
              key={categoria.id}
              title={categoria.nome}
              className={cn('h-full', CLASSES_DA_COR[corDeIdentidade(categoria.cor, categoria.nome)].ponto)}
              style={{ width: `${(valorDe(categoria) / (total || 1)) * 100}%` }}
            />
          ))}
        </span>
      </header>

      {categorias.length === 0 ? (
        <Vazio
          icone={<IconeEtiqueta />}
          titulo="Nenhuma categoria"
          descricao="Crie a primeira pelo botão Nova categoria."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabela-leitura w-full">
            <thead>
              <tr>
                <th className="!pl-5.5">Categoria</th>
                {natureza === 'custo' ? (
                  <>
                    <th className="w-32">Uso</th>
                    <th className="w-20 text-right">Contas</th>
                    <th className="w-34 text-right">Em aberto</th>
                  </>
                ) : (
                  <>
                    <th className="w-32 text-right">{APURADO}</th>
                    <th className="w-16 text-right">Parte</th>
                  </>
                )}
                <th className="w-12 !pr-3" />
              </tr>
            </thead>
            <tbody>
              {categorias.map((categoria, indice) => {
                const valor = valorDe(categoria)
                const contas = emAberto?.[categoria.id]?.contas ?? 0
                return (
                  <tr
                    key={categoria.id}
                    draggable={podeEditar}
                    onDragStart={() => setArrastando(indice)}
                    onDragOver={(evento) => evento.preventDefault()}
                    onDrop={() => soltarEm(indice)}
                    className={cn(
                      'group',
                      arrastando === indice && 'opacity-40',
                      !categoria.ativo && 'opacity-55',
                      podeEditar && 'cursor-grab active:cursor-grabbing',
                    )}
                  >
                    <td className="max-w-0 !pl-5.5">
                      <span className="flex min-w-0 items-center gap-3">
                        <SeletorDeCor
                          nome={categoria.nome}
                          cor={categoria.cor}
                          desabilitado={!podeEditar}
                          aoEscolher={(cor: CorDeIdentidade) =>
                            alterar.mutate({ id: categoria.id, mudanca: { cor } })
                          }
                        />
                        <input
                          defaultValue={categoria.nome}
                          aria-label={`Renomear a categoria ${categoria.nome}`}
                          disabled={!podeEditar}
                          onBlur={(evento) => {
                            const nome = evento.target.value.trim()
                            if (nome && nome !== categoria.nome) {
                              alterar.mutate({ id: categoria.id, mudanca: { nome } })
                            }
                          }}
                          onKeyDown={(evento) => {
                            if (evento.key === 'Enter') evento.currentTarget.blur()
                            if (evento.key === 'Escape') {
                              evento.currentTarget.value = categoria.nome
                              evento.currentTarget.blur()
                            }
                          }}
                          className={cn(
                            'min-w-0 flex-1 rounded-[8px] border border-transparent bg-transparent px-1.5 py-1',
                            'text-base font-medium text-tinta-forte outline-none',
                            'hover:border-linha focus:border-[rgba(188,242,63,0.5)]',
                            !categoria.ativo && 'line-through',
                          )}
                        />
                        {natureza === 'receita' && categoria.ehBilheteria ? (
                          <span
                            title="Bilheteria: entra no ticket médio e escala com a lotação"
                            className="shrink-0 text-acento"
                          >
                            <IconeIngresso className="size-4" />
                            <span className="sr-only">Bilheteria</span>
                          </span>
                        ) : null}
                      </span>
                    </td>
                    {natureza === 'custo' ? (
                      <>
                        <td>
                          <Etiqueta tom={TOM_DO_USO[categoria.uso]}>{ROTULO_USO[categoria.uso]}</Etiqueta>
                        </td>
                        <td className="num text-right text-sm text-tinta2">
                          {contas > 0 ? contas : <span className="text-tinta3">—</span>}
                        </td>
                        <td className="text-right">
                          {valor > 0 ? (
                            <Valor centavos={valor} className="text-md font-semibold text-tinta-forte" />
                          ) : (
                            <span className="text-tinta3">—</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="text-right">
                          {valor > 0 ? (
                            <Valor centavos={valor} lucro className="text-md font-semibold" />
                          ) : (
                            <span className="text-tinta3">—</span>
                          )}
                        </td>
                        <td className="num text-right text-xs text-tinta2">
                          {valor > 0 && totalRecebido > 0
                            ? `${Math.round(razaoEmBps(valor, totalRecebido) / 100)}%`
                            : '—'}
                        </td>
                      </>
                    )}
                    <td className="!pr-3 text-right">
                      <Menu
                        titulo={categoria.nome}
                        gatilho={
                          <Botao
                            variante="fantasma"
                            tamanho="icone-sm"
                            aria-label={`Ações de ${categoria.nome}`}
                          >
                            <IconeReticencias />
                          </Botao>
                        }
                        itens={itensDoMenu(categoria)}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {rodape ? (
        <p className="border-t border-linha-sutil px-5.5 py-4 text-xs leading-relaxed text-tinta3">
          {rodape}
        </p>
      ) : null}
    </section>
  )
}

/**
 * Nova categoria: nome, natureza, cor e — conforme a natureza — onde ela é
 * usada (custo) ou se é bilheteria (receita).
 */
function FormularioDeCategoria({ aoFechar }: { aoFechar: () => void }) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [nome, setNome] = useState('')
  const [natureza, setNatureza] = useState<NaturezaCategoria>('custo')
  const [cor, setCor] = useState<CorDeIdentidade | null>(null)
  const [uso, setUso] = useState<UsoCategoria>('evento')
  const [ehBilheteria, setEhBilheteria] = useState(false)
  const [erro, setErro] = useState<string | undefined>()

  const salvar = useMutation({
    mutationFn: () =>
      criar<CategoriaVisivel>('/api/categorias', {
        nome: nome.trim(),
        natureza,
        cor,
        ...(natureza === 'custo' ? { uso } : { ehBilheteria }),
      }),
    onSuccess: () => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.categorias() })
      aoFechar()
    },
    onError: (falha) => avisos.falhou('Não consegui criar a categoria', mensagemDoErro(falha)),
  })

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo="Nova categoria"
      descricao="Classifica contas e receitas em todo evento"
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primario"
            carregando={salvar.isPending}
            onClick={() => {
              if (!nome.trim()) {
                setErro('dê um nome à categoria')
                return
              }
              salvar.mutate()
            }}
          >
            Salvar categoria
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Campo rotulo="Nome" erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={nome}
              onChange={(evento) => {
                setNome(evento.target.value)
                setErro(undefined)
              }}
              placeholder="Ex.: Estrutura e som"
            />
          )}
        </Campo>

        <div className="flex flex-col gap-2">
          <span className="rotulo">Natureza</span>
          <div className="vidro-fino self-start rounded-[14px] p-1">
            <ControleSegmentado
              rotulo="Natureza"
              tamanho="sm"
              valor={natureza}
              aoMudar={setNatureza}
              opcoes={[
                { valor: 'custo', rotulo: 'Custo' },
                { valor: 'receita', rotulo: 'Receita' },
              ]}
            />
          </div>
        </div>

        <SeletorDeCorEmLinha nome={nome || 'categoria'} cor={cor} aoEscolher={setCor} rotulo="Cor" />

        {natureza === 'custo' ? (
          <div className="flex flex-col gap-2">
            <span className="rotulo">Onde é usada</span>
            <div className="vidro-fino self-start rounded-[14px] p-1">
              <ControleSegmentado
                rotulo="Onde é usada"
                tamanho="sm"
                valor={uso}
                aoMudar={setUso}
                opcoes={USOS_CATEGORIA.map((valor) => ({ valor, rotulo: ROTULO_USO[valor] }))}
              />
            </div>
            <p className="text-xs text-tinta3">
              Fixo aparece no custo mensal; evento, na grade de cada festa.
            </p>
          </div>
        ) : (
          <label className="flex items-center justify-between gap-4 rounded-[var(--raio)] border border-linha px-4 py-3">
            <span>
              <span className="block text-sm font-semibold text-tinta-forte">É bilheteria</span>
              <span className="block text-xs text-tinta3">
                Entra no ticket médio e escala com a lotação no ponto de equilíbrio
              </span>
            </span>
            <Interruptor ligado={ehBilheteria} aoMudar={setEhBilheteria} rotulo="É bilheteria" />
          </label>
        )}
      </div>
    </Modal>
  )
}
