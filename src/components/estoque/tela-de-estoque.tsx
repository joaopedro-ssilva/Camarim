'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { BotaoDeDensidade, useDensidadeDaLeitura } from '@/components/grades/densidade'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { useAvisos } from '@/components/ui/avisos'
import { Etiqueta, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeCaixa, IconeMais } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { BarraDeVidro, CampoDeBusca, ControleSegmentado } from '@/components/ui/segmentado'
import { formatarDataCurta } from '@/lib/dates'
import { atualizar, buscar, mensagemDoErro } from '@/lib/http'
import { chaves } from '@/lib/query'
import { plural } from '@/lib/ui'
import {
  comUnidade,
  estaAbaixoDoMinimo,
  situacaoDoItem,
  valorParado,
  type SituacaoDoItem,
} from '@/modules/estoque/domain/estoque'
import { GRUPOS_DE_ITEM, ROTULO_GRUPO, type GrupoDeItem } from '@/modules/estoque/schema'
import type { ItemVisivel } from '@/modules/estoque/types'
import { FormularioDeItem } from './formulario-de-item'
import { HistoricoDoItem } from './historico-do-item'
import { RegistrarMovimento } from './registrar-movimento'

type Filtro = 'todos' | GrupoDeItem

/**
 * Estoque: o que a produtora tem guardado entre uma festa e outra.
 *
 * A pergunta da tela é "preciso comprar?", então a coluna que manda é o Saldo. O
 * valor parado aparece neutro, e o aviso ao lado diz o que ele NÃO é: não entra no
 * resultado de festa nenhuma (docs/ESTOQUE.md, seção 2).
 *
 * Filtro, busca e modais são estado local. O dado vem do servidor uma vez.
 */
export function TelaDeEstoque({
  inicial,
  hoje,
  podeCadastrar,
  podeLancar,
}: {
  inicial: ItemVisivel[]
  hoje: string
  podeCadastrar: boolean
  podeLancar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const pendentes = usePendentesDeExclusao()
  const [densidade, alternarDensidade] = useDensidadeDaLeitura()
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const [busca, setBusca] = useState('')
  const [formulario, setFormulario] = useState<{ item: ItemVisivel | null } | null>(null)
  const [lancando, setLancando] = useState<{ itemId: string | null } | null>(null)
  const [historicoId, setHistoricoId] = useState<string | null>(null)

  const { data: todos = inicial } = useQuery({
    queryKey: chaves.estoque(),
    queryFn: () => buscar<ItemVisivel[]>('/api/estoque/itens?incluirInativos=true'),
    initialData: inicial,
  })

  const ativos = useMemo(
    () => todos.filter((item) => item.ativo && !pendentes.has(item.id)),
    [todos, pendentes],
  )
  const inativos = useMemo(() => todos.filter((item) => !item.ativo), [todos])

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    return ativos.filter(
      (item) =>
        (filtro === 'todos' || item.grupo === filtro) &&
        (!termo || item.nome.toLocaleLowerCase('pt-BR').includes(termo)),
    )
  }, [ativos, filtro, busca])

  const abaixo = ativos.filter((item) => estaAbaixoDoMinimo(item.saldo, item.estoqueMinimo)).length
  const comSaldo = ativos.filter((item) => item.saldo > 0).length
  const parado = valorParado(ativos)
  const semPreco = ativos.filter((item) => item.saldo > 0 && item.custoReferenciaCentavos === null).length
  const historico = todos.find((item) => item.id === historicoId) ?? null

  const urlDoItem = useCallback((id: string) => `/api/estoque/itens/${id}`, [])
  const descreverItem = useCallback((item: ItemVisivel) => item.nome, [])
  const excluirSemHistorico = useExclusaoComDesfazer<ItemVisivel>({
    chave: chaves.estoque(),
    url: urlDoItem,
    descrever: descreverItem,
  })

  const mudarAtivo = useMutation({
    mutationFn: ({ item, ativo }: { item: ItemVisivel; ativo: boolean }) =>
      atualizar(`/api/estoque/itens/${item.id}`, { ativo }),
    onMutate: async ({ item, ativo }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.estoque(), exact: true })
      const antes = clienteDeQuery.getQueryData<ItemVisivel[]>(chaves.estoque())
      clienteDeQuery.setQueryData<ItemVisivel[]>(chaves.estoque(), (atual) =>
        atual?.map((linha) => (linha.id === item.id ? { ...linha, ativo } : linha)),
      )
      return { antes }
    },
    onError: (falha, _variaveis, contexto) => {
      if (contexto?.antes) clienteDeQuery.setQueryData(chaves.estoque(), contexto.antes)
      avisos.falhou('Não consegui mudar o item', mensagemDoErro(falha))
    },
    onSettled: () => void clienteDeQuery.invalidateQueries({ queryKey: chaves.estoque() }),
  })

  /** Com histórico, desativa (o livro fica); sem histórico, some de verdade. */
  function tirar(item: ItemVisivel) {
    if (item.ultimoDia) mudarAtivo.mutate({ item, ativo: false })
    else excluirSemHistorico(item.id)
  }

  const acoes = (item: ItemVisivel) => (
    <span className="flex items-center justify-end gap-1">
      {podeLancar ? (
        <Botao variante="secundario" tamanho="xs" onClick={() => setLancando({ itemId: item.id })}>
          Lançar
        </Botao>
      ) : null}
      <Menu
        titulo={item.nome}
        gatilho={
          <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${item.nome}`}>
            <IconeReticencias />
          </Botao>
        }
        itens={[
          { rotulo: 'Ver histórico', aoEscolher: () => setHistoricoId(item.id) },
          ...(podeCadastrar
            ? [
                { rotulo: 'Editar item', aoEscolher: () => setFormulario({ item }) },
                {
                  rotulo: item.ultimoDia ? 'Desativar item' : 'Excluir item',
                  aoEscolher: () => tirar(item),
                  perigo: true,
                },
              ]
            : []),
        ]}
      />
    </span>
  )

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Estoque"
        apoio="O que sobrou das festas e está guardado para as próximas"
        acoes={
          <>
            {podeCadastrar ? (
              <Botao
                variante={ativos.length === 0 ? 'primario' : 'secundario'}
                onClick={() => setFormulario({ item: null })}
              >
                <IconeMais className="size-4" />
                Novo item
              </Botao>
            ) : null}
            {podeLancar && ativos.length > 0 ? (
              <Botao variante="primario" onClick={() => setLancando({ itemId: null })}>
                Lançar no estoque
              </Botao>
            ) : null}
          </>
        }
      />

      {ativos.length > 0 ? (
        <Vidro className="grid gap-5 px-6.5 py-5 @3xl:grid-cols-3">
          <Metrica rotulo="Itens com saldo" apoio={`de ${plural(ativos.length, 'item', 'itens')} cadastrados`}>
            <span className="cifra text-2xl text-tinta-forte">{comSaldo.toLocaleString('pt-BR')}</span>
          </Metrica>
          <Metrica
            rotulo="Abaixo do mínimo"
            apoio={abaixo > 0 ? 'hora de comprar antes da próxima festa' : 'tudo acima do mínimo'}
          >
            <span className={abaixo > 0 ? 'cifra text-2xl text-atencao' : 'cifra text-2xl text-tinta-forte'}>
              {abaixo.toLocaleString('pt-BR')}
            </span>
          </Metrica>
          <Metrica
            rotulo="Valor parado"
            apoio={
              semPreco > 0
                ? `estimativa; ${plural(semPreco, 'item', 'itens')} sem preço`
                : 'estimativa; não entra no resultado das festas'
            }
          >
            <Valor centavos={parado} className="cifra text-2xl text-tinta-forte" />
          </Metrica>
        </Vidro>
      ) : null}

      {ativos.length > 0 ? (
        <BarraDeVidro className="flex-wrap">
          <CampoDeBusca
            comAtalho
            valor={busca}
            aoMudar={setBusca}
            placeholder="Buscar item"
            rotulo="Buscar item"
            className="basis-56"
          />
          <ControleSegmentado
            rotulo="Grupo"
            valor={filtro}
            aoMudar={setFiltro}
            opcoes={[
              { valor: 'todos', rotulo: 'Todos' },
              ...GRUPOS_DE_ITEM.map((grupo) => ({ valor: grupo, rotulo: ROTULO_GRUPO[grupo] })),
            ]}
          />
          <span className="hidden @4xl:inline-flex">
            <BotaoDeDensidade densidade={densidade} alternar={alternarDensidade} />
          </span>
        </BarraDeVidro>
      ) : null}

      <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {ativos.length === 0 ? (
          <Vazio
            icone={<IconeCaixa />}
            titulo="Comece pelo que sobrou da última festa"
            descricao="Cadastre a bebida, o copo, a pulseira. Na próxima compra, você sabe o que já tem guardado."
            acao={
              podeCadastrar ? (
                <Botao variante="secundario" onClick={() => setFormulario({ item: null })}>
                  Cadastrar item
                </Botao>
              ) : null
            }
          />
        ) : visiveis.length === 0 ? (
          <Vazio
            icone={<IconeCaixa />}
            titulo="Nada com esse filtro"
            descricao="Mude a busca ou o grupo para ver os outros itens."
          />
        ) : (
          <>
            <ul className="@4xl:hidden">
              {visiveis.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-b border-linha-sutil px-5 py-4 last:border-0">
                  <button type="button" onClick={() => setHistoricoId(item.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-semibold text-tinta-forte">{item.nome}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-tinta3">
                      <span className="num font-semibold text-tinta">{comUnidade(item.saldo, item.unidade)}</span>
                      <Situacao item={item} />
                    </span>
                  </button>
                  {acoes(item)}
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto @4xl:block">
              <table data-densidade={densidade} className="tabela-leitura w-full [&_thead_th]:!border-t-0">
                <thead>
                  <tr>
                    <th className="!pl-6">Item</th>
                    <th className="w-26">Grupo</th>
                    <th className="w-32 text-right">Saldo</th>
                    <th className="hidden w-20 text-right @5xl:table-cell">Mínimo</th>
                    <th className="hidden w-28 text-right @5xl:table-cell">Parado</th>
                    <th className="hidden w-26 @5xl:table-cell">Último</th>
                    <th className="w-36">Situação</th>
                    <th className="w-28" aria-label="Ações" />
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((item) => (
                    <tr key={item.id}>
                      <td className="!pl-6">
                        <button
                          type="button"
                          onClick={() => setHistoricoId(item.id)}
                          className="text-left text-sm font-semibold text-tinta-forte hover:underline"
                        >
                          {item.nome}
                        </button>
                      </td>
                      <td className="text-xs text-tinta2">{ROTULO_GRUPO[item.grupo]}</td>
                      <td className="coluna-valor num whitespace-nowrap text-right text-sm font-semibold text-tinta-forte">
                        {comUnidade(item.saldo, item.unidade)}
                      </td>
                      <td className="num hidden text-right text-xs text-tinta2 @5xl:table-cell">
                        {item.estoqueMinimo ?? '—'}
                      </td>
                      <td className="hidden text-right text-xs text-tinta2 @5xl:table-cell">
                        {item.custoReferenciaCentavos !== null && item.saldo > 0 ? (
                          <Valor centavos={valorParado([item])} />
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="num hidden whitespace-nowrap text-xs text-tinta3 @5xl:table-cell">
                        {item.ultimoDia ? formatarDataCurta(item.ultimoDia) : '—'}
                      </td>
                      <td>
                        <Situacao item={item} />
                      </td>
                      <td className="!pr-4">{acoes(item)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {inativos.length > 0 ? (
        <details className="solido rounded-[var(--raio-grande)] px-6 py-4">
          <summary className="cursor-pointer text-sm font-semibold text-tinta2">
            {plural(inativos.length, 'item desativado', 'itens desativados')}
          </summary>
          <ul className="mt-3">
            {inativos.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 border-t border-linha-sutil py-3">
                <span className="min-w-0 truncate text-sm text-tinta2">
                  {item.nome} · <span className="num">{comUnidade(item.saldo, item.unidade)}</span>
                </span>
                {podeCadastrar ? (
                  <Botao variante="fantasma" tamanho="xs" onClick={() => mudarAtivo.mutate({ item, ativo: true })}>
                    Reativar
                  </Botao>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {formulario ? (
        <FormularioDeItem item={formulario.item} aoFechar={() => setFormulario(null)} />
      ) : null}
      {lancando ? (
        <RegistrarMovimento
          itens={ativos}
          itemInicial={lancando.itemId}
          hoje={hoje}
          aoFechar={() => setLancando(null)}
        />
      ) : null}
      {historico ? (
        <HistoricoDoItem item={historico} podeExcluir={podeLancar} aoFechar={() => setHistoricoId(null)} />
      ) : null}
    </Rota>
  )
}

const ROTULO_SITUACAO: Record<SituacaoDoItem, string> = {
  sem_estoque: 'Sem estoque',
  abaixo: 'Abaixo do mínimo',
  ok: 'Em dia',
}

function Situacao({ item }: { item: ItemVisivel }) {
  const situacao = situacaoDoItem(item.saldo, item.estoqueMinimo)
  return (
    <Etiqueta tom={situacao === 'ok' ? 'neutro' : situacao === 'abaixo' ? 'atencao' : 'apagado'} comPonto>
      {ROTULO_SITUACAO[situacao]}
    </Etiqueta>
  )
}

function Metrica({ rotulo, apoio, children }: { rotulo: string; apoio: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="rotulo">{rotulo}</span>
      {children}
      <span className="text-xs text-tinta3">{apoio}</span>
    </div>
  )
}
