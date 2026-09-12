'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { ROTULO_CENARIO_RECEITA, type EntradaAtualizarReceita } from '@/modules/receitas/schema'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import { CampoDoCartao, SetasDeOrdem } from './cartao'
import { useEhCompacto } from './usar-largura'
import { CelulaSelecao, CelulaTexto, CelulaValor } from './celula'
import { useGrupos, useRecolhidas } from './agrupar'
import { IconeChevron } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'

/**
 * Grade de receitas. Mesma mecânica da grade de custos, com duas colunas a
 * menos.
 *
 * A marca de bilheteria SAIU daqui. Ela continua existindo e continua mudando
 * cálculo (ticket médio e ponto de equilíbrio), mas passou a ser propriedade da
 * CATEGORIA — marcada uma vez em Cadastros, não em cada lançamento. A pergunta
 * do dono do produto foi exatamente essa: por que ele tinha que dizer de novo,
 * em toda linha, que ingresso é ingresso.
 *
 * Quem é bilheteria aparece nesta tela como legenda ao lado do nome da
 * categoria, para o cálculo não ficar invisível — só não é mais editável aqui.
 */
export function GradeDeReceitas({
  eventoId,
  inicial,
  categorias,
  podeEditar,
}: {
  eventoId: string
  inicial: ReceitaVisivel[]
  categorias: CategoriaVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const ehCompacto = useEhCompacto()
  const chave = chaves.receitasDoEvento(eventoId)
  const [arrastando, setArrastando] = useState<number | null>(null)

  const { data: receitas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${eventoId}`),
    initialData: inicial,
  })

  /**
   * Repetir o previsto: preenche de uma vez o que ainda não foi apurado.
   *
   * O dono do produto reclamou de ter que digitar o realizado à mão linha por
   * linha, e ele está certo — na maior parte das linhas o valor apurado é
   * exatamente o previsto. Cachê combinado é pago pelo combinado; locação é a
   * do contrato. O que de fato varia é bar, bebida e bilheteria.
   *
   * Duas decisões que tornam isto seguro em vez de perigoso:
   *
   * 1. **Só preenche o que está VAZIO.** Nunca sobrescreve valor digitado. Um
   *    botão que apaga trabalho manual é um botão que ninguém clica duas vezes.
   * 2. **Diz quantas linhas vai mexer**, no próprio rótulo, e desaparece quando
   *    não há nenhuma. Ação em lote sem contagem é aposta.
   *
   * Manda um PATCH por linha, e não um endpoint em lote, de propósito: a
   * arquitetura é de mutação granular (seção 7) e é ela que dá a atualização
   * otimista linha a linha. Com no máximo algumas dezenas de linhas por evento,
   * o custo é irrelevante; se um dia virar centena, aí vale o endpoint.
   */
  // Agrupado é o padrão, igual à grade de custos: numa festa a pergunta é
  // "quanto veio de bar?", não "qual foi a sétima linha".
  const [agrupado, setAgrupado] = useState(true)
  const grupos = useGrupos(receitas)
  const pastas = useRecolhidas()

  /**
   * O que a tabela percorre: cabeçalho de grupo e linha de receita na MESMA
   * lista.
   *
   * Podia ser um `<tbody>` por grupo, como na grade de custos, mas isso
   * obrigaria a renderizar o JSX da linha em dois lugares (agrupado e lista) ou
   * a extrair um componente com dez props de closure. Achatando, o JSX da linha
   * continua existindo UMA vez e o cabeçalho é só outro tipo de item.
   *
   * Grupo fechado devolve só o cabeçalho: as linhas nem entram na árvore, então
   * fechar pasta realmente alivia a tela em vez de só esconder com CSS.
   */
  const linhas = useMemo(() => {
    if (!agrupado) {
      return receitas.map((receita, indice) => ({ tipo: 'receita' as const, receita, indice }))
    }
    return grupos.flatMap((grupo) => {
      const cabecalho = {
        tipo: 'grupo' as const,
        grupo,
        previsto: somarLista(grupo.itens.map(({ item }) => item.valorPrevistoCentavos)),
        recebido: somarLista(grupo.itens.map(({ item }) => item.valorRealizadoCentavos ?? 0)),
      }
      if (pastas.estaRecolhida(grupo.categoriaId)) return [cabecalho]
      return [
        cabecalho,
        ...grupo.itens.map(({ item, indice }) => ({
          tipo: 'receita' as const,
          receita: item,
          indice,
        })),
      ]
    })
  }, [agrupado, grupos, receitas, pastas])

  const semRecebido = receitas.filter((receita) => receita.valorRealizadoCentavos === null)

  function repetirEsperado() {
    for (const receita of semRecebido) {
      editar.mutate({
        id: receita.id,
        mudanca: { valorRealizadoCentavos: receita.valorPrevistoCentavos },
      })
    }
  }

  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: EntradaAtualizarReceita }) =>
      atualizar<ReceitaVisivel>(`/api/receitas/${id}`, mudanca),
    onMutate: async ({ id, mudanca }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ReceitaVisivel[]>(chave)
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) =>
          linha.id === id
            ? {
                ...linha,
                ...(mudanca.categoriaId !== undefined && { categoriaId: mudanca.categoriaId }),
                ...(mudanca.descricao !== undefined && { descricao: mudanca.descricao }),
                ...(mudanca.valorPrevistoCentavos !== undefined && {
                  valorPrevistoCentavos: mudanca.valorPrevistoCentavos,
                }),
                ...(mudanca.valorRealizadoCentavos !== undefined && {
                  valorRealizadoCentavos: mudanca.valorRealizadoCentavos ?? null,
                }),
              }
            : linha,
        ),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui salvar essa linha', mensagemDoErro(erro))
    },
    onSuccess: (salva) => {
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === salva.id ? salva : linha)),
      )
    },
  })

  const adicionar = useMutation({
    mutationFn: () => {
      const primeira = categorias[0]
      if (!primeira) throw new Error('cadastre uma categoria de receita antes')
      return criar<ReceitaVisivel>('/api/receitas', {
        eventoId,
        categoriaId: primeira.id,
        descricao: 'nova receita',
        valorPrevistoCentavos: 0,
      })
    },
    onSuccess: (nova) => {
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) => [...(atual ?? []), nova])
      requestAnimationFrame(() => {
        const alvo = document.querySelector<HTMLElement>(
          `[data-linha="${receitas.length}"][data-coluna="descricao-receita"]`,
        )
        alvo?.focus()
        if (alvo instanceof HTMLInputElement) alvo.select()
      })
    },
    onError: (erro) => avisos.falhou('não consegui adicionar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) => remover(`/api/receitas/${id}`),
    onMutate: async (id) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ReceitaVisivel[]>(chave)
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) =>
        (atual ?? []).filter((linha) => linha.id !== id),
      )
      return { anterior }
    },
    onError: (erro, _id, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui excluir', mensagemDoErro(erro))
    },
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/receitas/ordem', { eventoId, ids }),
    onError: (erro) => {
      clienteDeQuery.invalidateQueries({ queryKey: chave })
      avisos.falhou('não consegui reordenar', mensagemDoErro(erro))
    },
  })

  const totais = useMemo(
    () => ({
      previsto: somarLista(receitas.map((receita) => receita.valorPrevistoCentavos)),
      realizado: somarLista(receitas.map((receita) => receita.valorRealizadoCentavos ?? 0)),
      bilheteria: somarLista(
        receitas
          .filter((receita) => receita.ehBilheteria)
          .map((receita) => receita.valorRealizadoCentavos ?? 0),
      ),
    }),
    [receitas],
  )

  const opcoesDeCategoria = useMemo(
    () => categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome })),
    [categorias],
  )

  function aplicarOrdem(reordenados: ReceitaVisivel[]) {
    clienteDeQuery.setQueryData(chave, reordenados)
    reordenar.mutate(reordenados.map((linha) => linha.id))
  }

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...receitas]
    const [movida] = reordenados.splice(arrastando, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    aplicarOrdem(reordenados)
    setArrastando(null)
  }

  /** Reordenar por setas: funciona em toque, ao contrário do arrastar. */
  function mover(indice: number, direcao: -1 | 1) {
    const destino = indice + direcao
    if (destino < 0 || destino >= receitas.length) return
    const reordenados = [...receitas]
    const [movida] = reordenados.splice(indice, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    aplicarOrdem(reordenados)
  }

  if (receitas.length === 0) {
    return (
      <Vazio
        titulo="Nenhuma receita lançada"
        descricao="Comece pela bilheteria prevista. Bar, camarote e patrocínio entram como linhas separadas."
        acao={
          podeEditar ? (
            <Botao variante="primario" onClick={() => adicionar.mutate()}>
              Adicionar receita
            </Botao>
          ) : null
        }
      />
    )
  }

  return (
    <div className="flex flex-col">
      {/* A barra da grade: modo de leitura à esquerda, ações à direita. */}
      {!ehCompacto ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-2">
          <span className="flex items-center gap-1">
            <Botao
              variante={agrupado ? 'secundario' : 'fantasma'}
              tamanho="sm"
              onClick={() => setAgrupado(true)}
            >
              Por categoria
            </Botao>
            <Botao
              variante={agrupado ? 'fantasma' : 'secundario'}
              tamanho="sm"
              onClick={() => setAgrupado(false)}
            >
              Lista
            </Botao>
          </span>

          <span className="flex items-center gap-1">
            {podeEditar && semRecebido.length > 0 ? (
              <Botao variante="fantasma" tamanho="sm" onClick={repetirEsperado}>
                Marcar {plural(semRecebido.length, 'receita', 'receitas')} como{' '}
                {semRecebido.length === 1 ? 'recebida' : 'recebidas'}
              </Botao>
            ) : null}
            {agrupado ? (
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={() =>
                  pastas.recolhidas.size > 0
                    ? pastas.abrirTodas()
                    : pastas.fecharTodas(grupos.map((grupo) => grupo.categoriaId))
                }
              >
                {pastas.recolhidas.size > 0 ? 'Abrir todas' : 'Fechar todas'}
              </Botao>
            ) : null}
          </span>
        </div>
      ) : null}

      {/* Celular: cartões. Mesmo dado, mesmas células, mesma edição otimista. */}
      {ehCompacto ? (
      <ul className="flex flex-col gap-2 p-2">
        {receitas.map((receita, indice) => (
          <CartaoDeReceita
            key={receita.id}
            receita={receita}
            indice={indice}
            total={receitas.length}
            podeEditar={podeEditar}
            opcoesDeCategoria={opcoesDeCategoria}
            aoEditar={(mudanca) => editar.mutate({ id: receita.id, mudanca })}
            aoExcluir={() => excluir.mutate(receita.id)}
            aoMover={(direcao) => mover(indice, direcao)}
          />
        ))}

        <li className="flex items-center justify-between border-t border-linha-forte px-2 pt-3 text-sm">
          <span className="font-medium text-tinta2">
            Total · {plural(receitas.length, 'linha', 'linhas')}
          </span>
          <span className="text-right">
            <Valor centavos={totais.previsto} destacado />
            <span className="block text-2xs text-tinta3">previsto</span>
          </span>
        </li>
      </ul>
      ) : (
      <div className="overflow-x-auto">
        <table className="grade-densa w-full min-w-[38rem]">
          <thead>
            <tr>
              <th className="w-6" />
              {/* Agrupado, o nome da categoria já está na faixa do grupo. Repetir
                  em cada linha foi a primeira coisa que o dono do produto
                  reclamou na grade de custos; a coluna encolhe e guarda só a
                  ação de mover de categoria. */}
              <th className={agrupado ? 'w-16' : 'w-28'}>
                {agrupado ? <span className="sr-only">Mover de categoria</span> : 'Categoria'}
              </th>
              <th className="w-48">Descrição</th>
              <th className="w-24 text-right">{ROTULO_CENARIO_RECEITA.orcado}</th>
              <th className="w-24 text-right">{ROTULO_CENARIO_RECEITA.realizado}</th>
              {/* Sem largura: absorve a sobra, para os dados ficarem juntos à esquerda. */}
              <th />
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => {
              if (linha.tipo === 'grupo') {
                const grupo = linha.grupo
                const recolhida = pastas.estaRecolhida(grupo.categoriaId)
                return (
                  <tr key={`grupo-${grupo.categoriaId}`}>
                    <td colSpan={3} className={cn(grupo.faixa, 'px-2.5 py-1.5')}>
                      <button
                        type="button"
                        onClick={() => pastas.alternar(grupo.categoriaId)}
                        aria-expanded={!recolhida}
                        className={cn(
                          'flex w-full items-center gap-2 text-left text-sm font-medium text-tinta',
                          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
                        )}
                      >
                        <IconeChevron
                          className={cn(
                            'size-3.5 shrink-0 text-tinta3 transition-transform duration-[var(--dur-1)]',
                            recolhida ? '-rotate-90' : 'rotate-0',
                          )}
                        />
                        <PontoDeCategoria nome={grupo.nome} cor={grupo.cor} />
                        {grupo.nome}
                        <span className="num text-2xs font-normal text-tinta3">
                          {grupo.itens.length}
                        </span>
                      </button>
                    </td>
                    <td className={cn(grupo.faixa, 'px-2.5 py-1.5 text-right')}>
                      <Valor centavos={linha.previsto} semSimbolo className="text-sm text-tinta2" />
                    </td>
                    <td className={cn(grupo.faixa, 'px-2.5 py-1.5 text-right')}>
                      <Valor centavos={linha.recebido} semSimbolo className="text-sm text-tinta2" />
                    </td>
                    <td className={grupo.faixa} />
                  </tr>
                )
              }

              const receita = linha.receita
              const indice = linha.indice
              // Nome da linha para o leitor de tela; posição quando ainda não há
              // descrição, porque "linha 3" referencia melhor que vazio.
              const daLinha = receita.descricao.trim() || `linha ${indice + 1}`
              return (
              <tr
                key={receita.id}
                draggable={podeEditar}
                onDragStart={() => setArrastando(indice)}
                onDragOver={(evento) => evento.preventDefault()}
                onDrop={() => soltarEm(indice)}
                className={cn('group', arrastando === indice && 'opacity-40')}
              >
                <td className="text-center">
                  <span
                    aria-hidden
                    className={cn(
                      'select-none text-tinta3',
                      podeEditar ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
                    )}
                  >
                    ⠿
                  </span>
                </td>
                <td>
                  {/* Mesma decisão da grade de custos: dentro da pasta a célula
                      mostra a AÇÃO, não o valor, e fica invisível até o hover. O
                      cabeçalho do grupo já diz a categoria. */}
                  <CelulaSelecao
                    linha={indice}
                    coluna="categoria-receita"
                    rotulo={
                      agrupado ? `Mover ${daLinha} para outra categoria` : `Categoria de ${daLinha}`
                    }
                    desabilitada={!podeEditar}
                    valor={agrupado ? null : receita.categoriaId}
                    {...(agrupado ? { placeholder: 'Mover…' } : {})}
                    opcoes={opcoesDeCategoria}
                    aoGravar={(valor) =>
                      valor && editar.mutate({ id: receita.id, mudanca: { categoriaId: valor } })
                    }
                    className={cn(agrupado && 'text-transparent group-hover:text-tinta3 focus:text-tinta3')}
                  />
                </td>
                <td>
                  <CelulaTexto
                    linha={indice}
                    coluna="descricao-receita"
                    rotulo={`Descrição de ${daLinha}`}
                    desabilitada={!podeEditar}
                    valor={receita.descricao}
                    placeholder="Descreva a receita"
                    aoGravar={(valor) =>
                      valor && editar.mutate({ id: receita.id, mudanca: { descricao: valor } })
                    }
                  />
                </td>
                <td>
                  <CelulaValor
                    linha={indice}
                    coluna="previsto"
                    rotulo={`Previsto de ${daLinha}`}
                    desabilitada={!podeEditar}
                    centavos={receita.valorPrevistoCentavos}
                    aoGravar={(valor) =>
                      editar.mutate({
                        id: receita.id,
                        mudanca: { valorPrevistoCentavos: valor ?? 0 },
                      })
                    }
                  />
                </td>
                <td>
                  {/*
                    A caixa confirma o esperado num clique; o campo continua ali
                    para quem recebeu valor diferente.

                    Duas coisas de propósito: a caixa só aparece quando o campo
                    está VAZIO (marcada, ela viraria ruído em toda linha já
                    fechada), e desmarcar não existe — para zerar, apaga-se o
                    campo, que é o gesto que já existia.
                  */}
                  <span className="flex items-center gap-1.5">
                    {podeEditar && receita.valorRealizadoCentavos === null ? (
                      <button
                        type="button"
                        onClick={() =>
                          editar.mutate({
                            id: receita.id,
                            mudanca: { valorRealizadoCentavos: receita.valorPrevistoCentavos },
                          })
                        }
                        title={`Recebi o esperado de ${daLinha}`}
                        aria-label={`Marcar como recebido o esperado de ${daLinha}`}
                        className={cn(
                          'alvo-de-toque grid size-4 shrink-0 place-items-center rounded-[var(--raio-pequeno)]',
                          'border border-linha text-transparent',
                          'hover:border-acento hover:text-acento',
                          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
                        )}
                      >
                        <span aria-hidden className="text-2xs leading-none">
                          ✓
                        </span>
                      </button>
                    ) : null}
                    <CelulaValor
                      linha={indice}
                      coluna="realizado-receita"
                      rotulo={`${ROTULO_CENARIO_RECEITA.realizado} de ${daLinha}`}
                      desabilitada={!podeEditar}
                      centavos={receita.valorRealizadoCentavos}
                      permiteVazio
                      aoGravar={(valor) =>
                        editar.mutate({
                          id: receita.id,
                          mudanca: { valorRealizadoCentavos: valor },
                        })
                      }
                    />
                  </span>
                </td>
                <td className="px-1 text-right">
                  {podeEditar ? (
                    <button
                      type="button"
                      onClick={() => excluir.mutate(receita.id)}
                      aria-label={`Excluir ${receita.descricao}`}
                      className="alvo-de-toque px-1.5 text-tinta3 opacity-0 hover:text-negativo group-hover:opacity-100 focus:opacity-100"
                    >
                      ×
                    </button>
                  ) : null}
                </td>
              </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-linha-forte bg-afundado">
              {/* 3, e não 4: a coluna Bilheteria saiu quando a marca virou
                  propriedade da categoria, e este colSpan ficou para trás — o
                  rodapé somava sete células numa tabela de seis e os totais
                  escorregavam uma coluna para a direita. */}
              <td colSpan={3} className="px-2.5 py-2 text-sm font-medium text-tinta2">
                Total · {plural(receitas.length, 'linha', 'linhas')}
                {totais.bilheteria > 0 ? (
                  <span className="ml-2 text-tinta3">
                    bilheteria <Valor centavos={totais.bilheteria} semSimbolo />
                  </span>
                ) : null}
              </td>
              <td className="px-2.5 py-2 text-right">
                <Valor centavos={totais.previsto} destacado semSimbolo />
              </td>
              <td className="px-2.5 py-2 text-right">
                <Valor centavos={totais.realizado} destacado semSimbolo />
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      )}

      {podeEditar ? (
        <div className="border-t border-linha px-2 py-2">
          <Botao variante="fantasma" tamanho="sm" onClick={() => adicionar.mutate()}>
            + Adicionar receita
          </Botao>
        </div>
      ) : null}
    </div>
  )
}

/**
 * A receita como cartão, no celular. Reusa as mesmas células e o mesmo `editar`
 * da tabela — salvar e a atualização otimista são idênticos.
 */
function CartaoDeReceita({
  receita,
  indice,
  total,
  podeEditar,
  opcoesDeCategoria,
  aoEditar,
  aoExcluir,
  aoMover,
}: {
  receita: ReceitaVisivel
  indice: number
  total: number
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  aoEditar: (mudanca: EntradaAtualizarReceita) => void
  aoExcluir: () => void
  aoMover: (direcao: -1 | 1) => void
}) {
  const daLinha = receita.descricao.trim() || `linha ${indice + 1}`

  return (
    <li className="rounded-[var(--raio-grande)] border border-linha bg-elevado p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        {/*
          Legenda, não caixa: a marca é da categoria e se edita em Cadastros.
          Continua visível porque ela muda o ticket médio, e número que muda por
          motivo invisível é número em que ninguém confia.
        */}
        <span className="text-xs text-tinta3">
          {receita.ehBilheteria ? 'Conta no ticket médio' : ''}
        </span>

        {podeEditar ? (
          <span className="flex items-center gap-1">
            <SetasDeOrdem indice={indice} total={total} rotulo={daLinha} aoMover={aoMover} />
            <button
              type="button"
              onClick={aoExcluir}
              aria-label={`Excluir ${daLinha}`}
              className="alvo-de-toque grid size-8 place-items-center rounded-[var(--raio)] border border-linha text-tinta3 hover:border-critico/50 hover:text-negativo"
            >
              <span aria-hidden>×</span>
            </button>
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <CampoDoCartao rotulo="Categoria">
          <CelulaSelecao
            linha={indice}
            coluna="categoria-receita"
            rotulo={`Categoria de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={receita.categoriaId}
            opcoes={opcoesDeCategoria}
            aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Descrição">
          <CelulaTexto
            linha={indice}
            coluna="descricao-receita"
            rotulo={`Descrição de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={receita.descricao}
            placeholder="Descreva a receita"
            aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
            className="text-right"
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Previsto">
          <CelulaValor
            linha={indice}
            coluna="previsto"
            rotulo={`Previsto de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={receita.valorPrevistoCentavos}
            aoGravar={(valor) => aoEditar({ valorPrevistoCentavos: valor ?? 0 })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo={ROTULO_CENARIO_RECEITA.realizado}>
          <CelulaValor
            linha={indice}
            coluna="realizado-receita"
            rotulo={`${ROTULO_CENARIO_RECEITA.realizado} de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={receita.valorRealizadoCentavos}
            permiteVazio
            aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
          />
        </CampoDoCartao>
      </div>
    </li>
  )
}
