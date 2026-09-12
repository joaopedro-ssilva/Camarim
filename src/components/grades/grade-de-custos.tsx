'use client'

import { useMemo, useState } from 'react'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { IconeAlerta, IconeChevron } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'
import { CLASSES_DA_COR, corDeIdentidade } from '@/lib/cores'
import { Botao } from '@/components/ui/botao'
import { useAvisos } from '@/components/ui/avisos'
import { aplicarBps, formatarPercentual, somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import {
  ROTULO_CENARIO_CUSTO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_TIPO_VALOR,
  type EntradaAtualizarCusto,
} from '@/modules/custos/schema'
import type { CustoVisivel } from '@/modules/custos/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { PessoaParaSelecao } from '@/modules/pessoas/types'
import { CampoDoCartao, SetasDeOrdem } from './cartao'
import { CelulaCalculada, CelulaData, CelulaSelecao, CelulaTexto, CelulaValor } from './celula'
import { useEhCompacto } from './usar-largura'
import { useCustosDoEvento } from './usar-custos'

/**
 * Grade de custos do evento.
 *
 * Requisitos da seção 8 implementados aqui:
 *  - Tab, Enter e Esc: em components/grades/celula.tsx
 *  - escolher pessoa preenche o orçado com o valor padrão dela, se vazio
 *  - totais recalculam NO CLIENTE, instantaneamente
 *  - salvar dispara PATCH da linha isolada, com atualização otimista
 *  - adicionar linha insere no fim e foca a primeira célula
 *  - reordenar por arrastar
 *
 * Nada aqui chama revalidatePath. A única fonte de verdade da tela é o cache do
 * TanStack Query, atualizado linha a linha por `useCustosDoEvento` — o mesmo
 * hook que a aba de contas a pagar usa.
 */
export function GradeDeCustos({
  eventoId,
  inicial,
  categorias,
  pessoas,
  receitaBrutaOrcada,
  receitaBrutaRealizada,
  podeEditar,
}: {
  eventoId: string
  inicial: CustoVisivel[]
  categorias: CategoriaVisivel[]
  pessoas: PessoaParaSelecao[]
  receitaBrutaOrcada: number
  receitaBrutaRealizada: number
  podeEditar: boolean
}) {
  const avisos = useAvisos()
  const ehCompacto = useEhCompacto()
  const { custos, editar, adicionar, excluir, reordenarLocalmente, mover } = useCustosDoEvento(
    eventoId,
    inicial,
  )
  const [arrastando, setArrastando] = useState<number | null>(null)
  // Agrupado é o padrão: é como se lê um orçamento de festa.
  const [agrupado, setAgrupado] = useState(true)
  const [recolhidas, setRecolhidas] = useState<Set<string>>(() => new Set())

  /**
   * Totais no cliente, na hora. É a diferença entre a grade parecer uma
   * planilha e parecer um formulário lento.
   */
  const totais = useMemo(() => {
    const fixoOrcado = somarLista(
      custos.filter((c) => c.tipoValor === 'fixo').map((c) => c.valorOrcadoCentavos),
    )
    const fixoRealizado = somarLista(
      custos.filter((c) => c.tipoValor === 'fixo').map((c) => c.valorRealizadoCentavos ?? 0),
    )
    const percentualOrcado = somarLista(
      custos
        .filter((c) => c.tipoValor === 'percentual')
        .map((c) => aplicarBps(receitaBrutaOrcada, c.percentualBps)),
    )
    const percentualRealizado = somarLista(
      custos
        .filter((c) => c.tipoValor === 'percentual')
        .map((c) => aplicarBps(receitaBrutaRealizada, c.percentualBps)),
    )
    return {
      orcado: fixoOrcado + percentualOrcado,
      realizado: fixoRealizado + percentualRealizado,
      pendentes: custos.filter((c) => c.statusPagamento === 'pendente').length,
    }
  }, [custos, receitaBrutaOrcada, receitaBrutaRealizada])

  /**
   * As pastas por categoria.
   *
   * Agrupar é o padrão porque é como o produtor pensa o orçamento de uma festa
   * ("quanto foi de atração?", "quanto de estrutura?") — uma lista plana de 30
   * linhas obriga a somar de cabeça o que o subtotal já responde.
   *
   * **A ordem dentro do grupo continua sendo a `ordem` gravada.** O agrupamento
   * não reescreve nada no banco: ele só reordena a leitura. Por isso, no modo
   * agrupado, arrastar sai de cena e a reordenação passa a ser por setas que
   * movem a linha DENTRO da categoria dela — arrastar uma linha para outro grupo
   * daria a entender que a categoria mudou junto, o que não acontece.
   */
  const grupos = useMemo(() => {
    const porCategoria = new Map<
      string,
      { nome: string; cor: string | null; itens: Array<{ custo: CustoVisivel; indice: number }> }
    >()

    custos.forEach((custo, indice) => {
      const atual = porCategoria.get(custo.categoriaId)
      if (atual) atual.itens.push({ custo, indice })
      else
        porCategoria.set(custo.categoriaId, {
          nome: custo.categoriaNome,
          cor: custo.categoriaCor,
          itens: [{ custo, indice }],
        })
    })

    return [...porCategoria.entries()].map(([categoriaId, dados]) => {
      const fixoOrcado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'fixo')
          .map(({ custo }) => custo.valorOrcadoCentavos),
      )
      const percentualOrcado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'percentual')
          .map(({ custo }) => aplicarBps(receitaBrutaOrcada, custo.percentualBps)),
      )
      const fixoRealizado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'fixo')
          .map(({ custo }) => custo.valorRealizadoCentavos ?? 0),
      )
      const percentualRealizado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'percentual')
          .map(({ custo }) => aplicarBps(receitaBrutaRealizada, custo.percentualBps)),
      )
      return {
        categoriaId,
        nome: dados.nome,
        cor: dados.cor,
        itens: dados.itens,
        orcado: fixoOrcado + percentualOrcado,
        realizado: fixoRealizado + percentualRealizado,
        pendentes: dados.itens.filter(({ custo }) => custo.statusPagamento === 'pendente').length,
      }
    })
  }, [custos, receitaBrutaOrcada, receitaBrutaRealizada])

  /**
   * Move uma linha para cima/baixo DENTRO da categoria dela.
   *
   * Troca de lugar com a linha vizinha do mesmo grupo no array plano — assim a
   * `ordem` gravada continua global e coerente, e o efeito visual é o esperado:
   * a linha anda dentro da pasta, não pula para outra.
   */
  function moverNoGrupo(indice: number, direcao: -1 | 1) {
    const alvo = custos[indice]
    if (!alvo) return
    const vizinho =
      direcao === -1
        ? [...custos.slice(0, indice)].reverse().find((c) => c.categoriaId === alvo.categoriaId)
        : custos.slice(indice + 1).find((c) => c.categoriaId === alvo.categoriaId)
    if (!vizinho) return

    const posicaoVizinho = custos.findIndex((c) => c.id === vizinho.id)
    const reordenados = [...custos]
    reordenados[indice] = vizinho
    reordenados[posicaoVizinho] = alvo
    reordenarLocalmente(reordenados)
  }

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
  /**
   * As linhas que ainda não foram pagas.
   *
   * O critério é o STATUS, não o valor preenchido. A versão anterior olhava
   * `valorRealizadoCentavos === null` e chamava a ação de "repetir o previsto",
   * o que descrevia o mecanismo em vez do ato: o produtor não quer repetir
   * número, quer dizer que pagou. Linha com valor digitado mas ainda pendente
   * ficava de fora da ação, que é justamente uma que ele quer marcar.
   */
  const naoPagos = custos.filter((custo) => custo.statusPagamento !== 'pago')

  /**
   * Marca todas como pagas, preenchendo o valor de quem está vazio.
   *
   * Mesmas travas da marcação linha a linha: não sobrescreve valor já digitado,
   * e não escreve em linha percentual, cujo realizado é calculado sobre a
   * receita e não digitado (DESAFIOS.md 1.4).
   */
  function marcarTodosPagos() {
    for (const custo of naoPagos) {
      const precisaPreencher =
        custo.tipoValor === 'fixo' && custo.valorRealizadoCentavos === null
      editar.mutate({
        id: custo.id,
        mudanca: {
          statusPagamento: 'pago',
          ...(precisaPreencher && { valorRealizadoCentavos: custo.valorOrcadoCentavos }),
        },
      })
    }
  }

  const opcoesDeCategoria = useMemo(
    () => categorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome })),
    [categorias],
  )

  const opcoesDePessoa = useMemo(
    () => pessoas.map((pessoa) => ({ valor: pessoa.id, rotulo: pessoa.nome })),
    [pessoas],
  )

  function adicionarLinha() {
    const primeira = categorias[0]
    if (!primeira) {
      avisos.falhou(
        'nenhuma categoria de custo',
        'cadastre ao menos uma categoria de custo antes de lançar.',
      )
      return
    }
    const posicaoNova = custos.length
    adicionar.mutate(primeira.id, {
      onSuccess: () => {
        // Insere no fim e foca a primeira célula da linha nova (seção 8).
        requestAnimationFrame(() => {
          const alvo = document.querySelector<HTMLElement>(
            `[data-linha="${posicaoNova}"][data-coluna="descricao"]`,
          )
          alvo?.focus()
          if (alvo instanceof HTMLInputElement) alvo.select()
        })
      },
    })
  }

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...custos]
    const [movida] = reordenados.splice(arrastando, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    reordenarLocalmente(reordenados)
    setArrastando(null)
  }

  if (custos.length === 0) {
    return (
      <Vazio
        titulo="Nenhum custo lançado"
        descricao="Comece pelo cachê da atração. No próximo evento, duplicar já traz tudo isso pronto."
        acao={
          podeEditar ? (
            <Botao variante="primario" onClick={adicionarLinha}>
              Adicionar custo
            </Botao>
          ) : null
        }
      />
    )
  }

  return (
    <div className="flex flex-col">
      {/*
        Celular: um cartão por custo, empilhado. Mesmo dado, outra interface —
        a seção 9 exige as duas. A tabela densa rolava na horizontal e escondia
        justamente as colunas de valor, que são o motivo da tela existir.

        Os dois lados compartilham as MESMAS células (`Celula*`) e o MESMO hook
        de mutação: editar no cartão salva igual, e a edição é otimista igual.
      */}
      {ehCompacto ? (
      <ul className="flex flex-col gap-2 p-2">
        {custos.map((custo, indice) => (
          <CartaoDeCusto
            key={custo.id}
            custo={custo}
            indice={indice}
            total={custos.length}
            podeEditar={podeEditar}
            opcoesDeCategoria={opcoesDeCategoria}
            opcoesDePessoa={opcoesDePessoa}
            pessoas={pessoas}
            receitaBrutaRealizada={receitaBrutaRealizada}
            aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
            aoExcluir={() => excluir.mutate(custo.id)}
            aoMover={(direcao) => mover(indice, direcao)}
          />
        ))}

        <li className="flex items-center justify-between border-t border-linha-forte px-2 pt-3 text-sm">
          <span className="font-medium text-tinta2">
            Total · {plural(custos.length, 'linha', 'linhas')}
            {totais.pendentes > 0 ? (
              <span className="ml-2 text-aviso">
                {plural(totais.pendentes, 'pendente', 'pendentes')}
              </span>
            ) : null}
          </span>
          <span className="text-right">
            <Valor centavos={totais.orcado} destacado />
            <span className="block text-2xs text-tinta3">{ROTULO_CENARIO_CUSTO.orcado.toLowerCase()}</span>
          </span>
        </li>
      </ul>
      ) : (
      <div className="flex flex-col">
        {/*
          Alternador de modo. Agrupado é o padrão e é a leitura natural de um
          orçamento; a visão plana existe para quem precisa da ordem manual
          livre, que só faz sentido sem pastas.
        */}
        <div className="flex items-center justify-between gap-3 border-b border-linha-sutil px-2.5 py-1.5">
          <div className="flex items-center gap-1">
            <Botao
              variante={agrupado ? 'secundario' : 'fantasma'}
              tamanho="sm"
              onClick={() => setAgrupado(true)}
              aria-pressed={agrupado}
            >
              Por categoria
            </Botao>
            <Botao
              variante={agrupado ? 'fantasma' : 'secundario'}
              tamanho="sm"
              onClick={() => setAgrupado(false)}
              aria-pressed={!agrupado}
            >
              Lista
            </Botao>
          </div>

          {agrupado && grupos.length > 0 ? (
            <Botao
              variante="fantasma"
              tamanho="sm"
              onClick={() =>
                setRecolhidas((atuais) =>
                  atuais.size === grupos.length
                    ? new Set()
                    : new Set(grupos.map((grupo) => grupo.categoriaId)),
                )
              }
            >
              {recolhidas.size === grupos.length ? 'Abrir todas' : 'Fechar todas'}
            </Botao>
          ) : null}
        </div>

        {podeEditar && naoPagos.length > 0 ? (
          <div className="flex justify-end px-2 pb-2">
            <Botao variante="fantasma" onClick={marcarTodosPagos}>
              Marcar {plural(naoPagos.length, 'conta', 'contas')} como {naoPagos.length === 1 ? 'paga' : 'pagas'}
            </Botao>
          </div>
        ) : null}

        <div className="overflow-x-auto">
        {/*
          O mínimo é a soma das colunas, e muda com o modo: agrupado a coluna de
          categoria é w-20, em "Lista" é w-40 (5rem a mais).

          Era 60rem fixo, que a 110% ficou MENOR que a caixa — a tabela se
          espremia dentro dela e o navegador encolhia coluna abaixo do declarado.
          Truncar sem reticências é a pior saída possível numa grade financeira:
          o número parece outro.

          Com o mínimo certo, nenhuma coluna corta; a grade rola de lado quando a
          janela não comporta, e para de rolar a partir de ~1620px.
        */}
        <table className={cn('grade-densa w-full', agrupado ? 'min-w-[65rem]' : 'min-w-[68rem]')}>
          <thead>
            <tr>
              <th className="w-6" />
              {/*
                Agrupado, esta coluna só abriga o "Mover…" que aparece no hover —
                então ela encolhe e devolve a largura para Descrição, que é o que
                identifica a linha. Com 160px fixos aqui, a 110% a descrição
                passou a cortar no meio da palavra ("cachê headli|").

                O nome da categoria não sofre: a linha de cabeçalho do grupo usa
                colSpan={5} e não está presa a esta largura.
              */}
              <th className={agrupado ? 'w-24' : 'w-36'}>
                {agrupado ? <span className="sr-only">Mover de categoria</span> : 'Categoria'}
              </th>
              {/*
                Largura explícita, e NÃO `w-full`.

                `w-full` numa célula de tabela é `width: 100%`: em layout
                automático essa coluna exige toda a largura disponível e as
                outras colapsam para o próprio min-content. Como as células aqui
                contêm campos que já são `w-full`, o min-content delas é quase
                zero — Pessoa e Tipo viravam "Bia Marq|" e "Valo|" mesmo com
                `w-40` e `w-28` declarados. A convenção `w-full` da seção 8 vale
                para tabela de LEITURA, onde as outras colunas têm texto que se
                defende sozinho; numa grade de campos editáveis ela não serve.

                16rem cabe a descrição mais longa do seed ("comissão do produtor
                (10% da receita)") sem cortar.
              */}
              <th className="w-40">Descrição</th>
              {/* 10rem, não 9: em 9 o nome de fornecedor do seed ("Som & Luz
                  Produções") perdia a última letra. Nome de pessoa cortado é
                  ambíguo de um jeito que nome de coluna não é. */}
              <th className="w-52">Pessoa</th>
              <th className="w-32">Tipo</th>
              <th className="w-24 text-right">{ROTULO_CENARIO_CUSTO.orcado}</th>
              <th className="w-24 text-right">{ROTULO_CENARIO_CUSTO.realizado}</th>
              <th className="w-32">Vencimento</th>
              <th className="w-24">Status</th>
              {/* Sem largura: é ESTA que absorve a sobra (ver table-layout no globals.css). */}
              <th />
            </tr>
          </thead>

          {agrupado ? (
            grupos.map((grupo) => {
              const recolhida = recolhidas.has(grupo.categoriaId)
              /*
               * A faixa da categoria tinge a linha de cabeçalho INTEIRA.
               *
               * Antes ela era `bg-afundado/70`, o mesmo poço do cabeçalho de
               * coluna — e com isso o cabeçalho do grupo tinha a silhueta de uma
               * linha de custo: "Atração" parecia um gasto chamado Atração. Foi
               * exatamente a leitura que o dono do produto relatou.
               *
               * Tem que ir em TODAS as células da linha, não só na primeira: uma
               * faixa que morre no meio da tabela lê como erro de renderização.
               */
              const faixa = CLASSES_DA_COR[corDeIdentidade(grupo.cor, grupo.nome)].faixa
              return (
                <tbody key={grupo.categoriaId}>
                  <tr>
                    <td colSpan={5} className={cn(faixa, 'px-2.5 py-1.5')}>
                      <button
                        type="button"
                        onClick={() =>
                          setRecolhidas((atuais) => {
                            const proximas = new Set(atuais)
                            if (proximas.has(grupo.categoriaId)) proximas.delete(grupo.categoriaId)
                            else proximas.add(grupo.categoriaId)
                            return proximas
                          })
                        }
                        aria-expanded={!recolhida}
                        className={cn(
                          'group/grupo flex w-full items-center gap-2 text-left text-sm font-medium text-tinta',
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
                        {/*
                          Sinal, não frase.

                          "2 a pagar" escrito em cada pasta somava oito pedaços
                          de texto numa tela que já é densa, e o produtor lê a
                          linha inteira só para descobrir se tem pendência. O
                          losango âmbar responde isso de relance; o número exato
                          aparece no hover e no leitor de tela, onde ele continua
                          sendo texto de verdade.

                          Âmbar porque pendente é STANDBY no vocabulário de
                          sinalização da seção 8 — não é erro, é o que ainda não
                          aconteceu.
                        */}
                        {grupo.pendentes > 0 ? (
                          <span
                            className="inline-flex items-center gap-1 text-aviso"
                            title={`${grupo.pendentes} ${grupo.pendentes === 1 ? 'conta a pagar' : 'contas a pagar'} nesta categoria`}
                          >
                            <IconeAlerta className="size-3.5 shrink-0" />
                            <span className="sr-only">
                              {plural(grupo.pendentes, 'conta a pagar', 'contas a pagar')}
                            </span>
                            <span
                              aria-hidden
                              className="num hidden text-2xs font-normal group-hover/grupo:inline"
                            >
                              {grupo.pendentes}
                            </span>
                          </span>
                        ) : null}
                      </button>
                    </td>
                    <td className={cn(faixa, 'px-2.5 py-1.5 text-right')}>
                      <Valor centavos={grupo.orcado} semSimbolo className="text-sm text-tinta2" />
                    </td>
                    <td className={cn(faixa, 'px-2.5 py-1.5 text-right')}>
                      <Valor centavos={grupo.realizado} semSimbolo className="text-sm text-tinta2" />
                    </td>
                    <td colSpan={3} className={faixa} />
                  </tr>

                  {!recolhida &&
                    grupo.itens.map(({ custo, indice }, posicao) => (
                      <LinhaDeCusto
                        key={custo.id}
                        custo={custo}
                        indice={indice}
                        podeEditar={podeEditar}
                        opcoesDeCategoria={opcoesDeCategoria}
                        opcoesDePessoa={opcoesDePessoa}
                        pessoas={pessoas}
                        receitaBrutaRealizada={receitaBrutaRealizada}
                        arrastando={false}
                        aoIniciarArraste={() => undefined}
                        aoSoltar={() => undefined}
                        aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
                        aoExcluir={() => excluir.mutate(custo.id)}
                        ordemNoGrupo={{
                          posicao,
                          total: grupo.itens.length,
                          aoMover: (direcao) => moverNoGrupo(indice, direcao),
                        }}
                      />
                    ))}
                </tbody>
              )
            })
          ) : (
          <tbody>
            {custos.map((custo, indice) => (
              <LinhaDeCusto
                key={custo.id}
                custo={custo}
                indice={indice}
                podeEditar={podeEditar}
                opcoesDeCategoria={opcoesDeCategoria}
                opcoesDePessoa={opcoesDePessoa}
                pessoas={pessoas}
                receitaBrutaRealizada={receitaBrutaRealizada}
                arrastando={arrastando === indice}
                aoIniciarArraste={() => setArrastando(indice)}
                aoSoltar={() => soltarEm(indice)}
                aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
                aoExcluir={() => excluir.mutate(custo.id)}
              />
            ))}
          </tbody>
          )}
          <tfoot>
            <tr className="border-t border-linha-forte bg-afundado">
              <td colSpan={5} className="px-2.5 py-2 text-sm font-medium text-tinta2">
                Total · {plural(custos.length, 'linha', 'linhas')}
                {totais.pendentes > 0 ? (
                  <span className="ml-2 text-aviso">
                    {plural(totais.pendentes, 'pendente', 'pendentes')}
                  </span>
                ) : null}
              </td>
              <td className="px-2.5 py-2 text-right">
                <Valor centavos={totais.orcado} destacado semSimbolo />
              </td>
              <td className="px-2.5 py-2 text-right">
                <Valor centavos={totais.realizado} destacado semSimbolo />
              </td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        </table>
        </div>
      </div>
      )}

      {podeEditar ? (
        <div className="border-t border-linha px-2 py-2">
          <Botao variante="fantasma" tamanho="sm" onClick={adicionarLinha}>
            + Adicionar custo
          </Botao>
        </div>
      ) : null}
    </div>
  )
}

function LinhaDeCusto({
  custo,
  indice,
  podeEditar,
  opcoesDeCategoria,
  opcoesDePessoa,
  pessoas,
  receitaBrutaRealizada,
  arrastando,
  aoIniciarArraste,
  aoSoltar,
  aoEditar,
  aoExcluir,
  ordemNoGrupo,
}: {
  custo: CustoVisivel
  indice: number
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  opcoesDePessoa: Array<{ valor: string; rotulo: string }>
  pessoas: PessoaParaSelecao[]
  receitaBrutaRealizada: number
  arrastando: boolean
  aoIniciarArraste: () => void
  aoSoltar: () => void
  aoEditar: (mudanca: EntradaAtualizarCusto) => void
  aoExcluir: () => void
  /**
   * Presente = a linha está dentro de uma pasta de categoria. A alça de
   * arrastar dá lugar às setas, que movem só dentro do grupo — arrastar entre
   * grupos sugeriria que a categoria muda junto, o que não acontece.
   */
  ordemNoGrupo?: { posicao: number; total: number; aoMover: (direcao: -1 | 1) => void }
}) {
  const ehPercentual = custo.tipoValor === 'percentual'
  // Nome da linha para o leitor de tela. Linha recém-criada ainda não tem
  // descrição, e "linha 4" é melhor referência que string vazia.
  const daLinha = custo.descricao.trim() || `linha ${indice + 1}`

  return (
    <tr
      draggable={podeEditar && !ordemNoGrupo}
      onDragStart={ordemNoGrupo ? undefined : aoIniciarArraste}
      onDragOver={ordemNoGrupo ? undefined : (evento) => evento.preventDefault()}
      onDrop={ordemNoGrupo ? undefined : aoSoltar}
      className={cn('group', arrastando && 'opacity-40')}
    >
      <td className="px-1 text-center">
        {ordemNoGrupo ? (
          podeEditar ? (
            <span className="flex items-center justify-center opacity-0 transition-opacity duration-[var(--dur-1)] group-hover:opacity-100 group-focus-within:opacity-100">
              <SetasDeOrdem
                compacta
                indice={ordemNoGrupo.posicao}
                total={ordemNoGrupo.total}
                rotulo={daLinha}
                aoMover={ordemNoGrupo.aoMover}
              />
            </span>
          ) : null
        ) : (
          <span
            aria-hidden
            className={cn(
              'select-none text-tinta3',
              podeEditar ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
            )}
            title="arraste para reordenar"
          >
            ⠿
          </span>
        )}
      </td>

      <td>
        {/*
          Dentro de uma pasta, o nome da categoria já está no cabeçalho do grupo
          — repetir em toda linha é só ruído. Mas o campo não pode sumir: trocar
          a categoria é o que MOVE a linha de pasta.

          A saída é mostrar a AÇÃO em vez do valor. Dentro da pasta o select fica
          vazio com "Mover…"; escolher uma categoria tira a linha daqui e a põe
          na outra pasta. Fora da pasta (modo Lista) ele volta a mostrar a
          categoria atual, porque ali ela é informação e não redundância.
        */}
        <CelulaSelecao
          linha={indice}
          coluna="categoria"
          rotulo={ordemNoGrupo ? `Mover ${daLinha} para outra categoria` : `Categoria de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={ordemNoGrupo ? null : custo.categoriaId}
          {...(ordemNoGrupo ? { placeholder: 'Mover…' } : {})}
          opcoes={opcoesDeCategoria}
          aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          className={cn(
            ordemNoGrupo &&
              // Invisível em repouso, aparece no hover ou no foco — o mesmo
              // comportamento do botão de excluir da linha. Repetir "Mover…"
              // oito vezes seria trocar um ruído por outro.
              'text-transparent group-hover:text-tinta3 focus:text-tinta3',
          )}
        />
      </td>

      <td>
        <CelulaTexto
          linha={indice}
          coluna="descricao"
          rotulo={`Descrição de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.descricao}
          placeholder="Descreva o custo"
          aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
        />
      </td>

      <td>
        <CelulaSelecao
          linha={indice}
          coluna="pessoa"
          rotulo={`Pessoa de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.pessoaId}
          placeholder="—"
          opcoes={opcoesDePessoa}
          aoGravar={(valor) => {
            const escolhida = pessoas.find((pessoa) => pessoa.id === valor)
            // Vincular pessoa preenche o orçado com o valor padrão dela, mas só
            // se o campo estiver vazio: nunca sobrescreve número já digitado.
            const preencheValor =
              escolhida?.valorPadraoCentavos != null &&
              custo.valorOrcadoCentavos === 0 &&
              custo.tipoValor === 'fixo'

            aoEditar({
              pessoaId: valor,
              ...(preencheValor
                ? { valorOrcadoCentavos: escolhida.valorPadraoCentavos as number }
                : {}),
            })
          }}
        />
      </td>

      <td>
        <CelulaSelecao
          linha={indice}
          coluna="tipo"
          rotulo={`Tipo de valor de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.tipoValor}
          opcoes={[
            { valor: 'fixo', rotulo: ROTULO_TIPO_VALOR.fixo },
            { valor: 'percentual', rotulo: ROTULO_TIPO_VALOR.percentual },
          ]}
          aoGravar={(valor) => valor && aoEditar({ tipoValor: valor as CustoVisivel['tipoValor'] })}
        />
      </td>

      {/*
        Orçado: valor em centavos quando fixo, percentual quando variável.
        CelulaValor serve aos dois porque bps e centavos têm a mesma forma —
        inteiro com duas casas decimais. Digitar "10,5" produz 1050, que lido
        como bps é 10,5%.
      */}
      <td className="coluna-valor">
        {ehPercentual ? (
          <CelulaValor
            linha={indice}
            coluna="orcado"
          rotulo={`Orçado de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={custo.percentualBps}
            aoGravar={(valor) => aoEditar({ percentual: ((valor ?? 0) / 100).toFixed(2) })}
            className="text-acento"
          />
        ) : (
          <CelulaValor
            linha={indice}
            coluna="orcado"
          rotulo={`Orçado de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={custo.valorOrcadoCentavos}
            aoGravar={(valor) => aoEditar({ valorOrcadoCentavos: valor ?? 0 })}
          />
        )}
      </td>

      {/*
        Realizado de custo percentual é CALCULADO sobre a receita realizada, não
        digitado (ver relatorios/domain/calculos.ts). Mostrar um campo editável
        aqui prometeria um controle que o cálculo não respeita.
      */}
      <td>
        {ehPercentual ? (
          <CelulaCalculada
            linha={indice}
            coluna="realizado"
          rotulo={`Realizado de ${daLinha}`}
            titulo={`${formatarPercentual(custo.percentualBps)} da receita realizada`}
          >
            <Valor centavos={aplicarBps(receitaBrutaRealizada, custo.percentualBps)} semSimbolo />
          </CelulaCalculada>
        ) : (
          <CelulaValor
            linha={indice}
            coluna="realizado"
            rotulo={`${ROTULO_CENARIO_CUSTO.realizado} de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={custo.valorRealizadoCentavos}
            permiteVazio
            aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
          />
        )}
      </td>

      <td>
        <CelulaData
          linha={indice}
          coluna="vencimento"
          rotulo={`Vencimento de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.dataVencimento}
          aoGravar={(valor) => aoEditar({ dataVencimento: valor })}
        />
      </td>

      <td className="px-2.5">
        {/*
          Marcar como pago PREENCHE o valor, num clique.

          Antes, confirmar um custo eram dois gestos em colunas diferentes:
          digitar de novo o valor em "Pago" e depois trocar o status. Nas linhas
          em que o pago é igual ao previsto — cachê combinado, locação de
          contrato, que é a maioria — o segundo gesto era transcrição pura.

          Só preenche quando está VAZIO: linha em que alguém já digitou um valor
          diferente do previsto (o fornecedor cobrou a mais) não é sobrescrita.

          Linha percentual fica de fora: o realizado dela é calculado sobre a
          receita, não digitado (DESAFIOS.md 1.4), e escrever ali seria mexer num
          campo que o cálculo ignora.

          Desmarcar NÃO apaga o valor. Quem volta para pendente está corrigindo o
          status, não dizendo que o custo deixou de existir — e apagar número que
          o usuário não pediu para apagar é a forma mais rápida de perder a
          confiança dele.
        */}
        {/*
          Pendente deixou de ser um RÓTULO clicável e virou uma AÇÃO.

          O verbo é "Pagar" e não "Marcar como pago", que foi o pedido literal.
          Com a frase inteira a coluna precisava de 9rem, a tabela passava da
          largura da janela e o botão ficava FORA DA TELA em 1500px — rótulo que
          ninguém alcança não serve a ninguém. "Pagar" cumpre a mesma intenção
          (ação explícita em vez de chip enigmático) e devolve 5rem para o resto
          da grade. A frase completa continua no title, para quem hesitar.

          A etiqueta "Pendente" descrevia um estado, e descobrir que clicar nela
          pagava a conta exigia tentar. Agora a linha não paga mostra o verbo, e
          a paga mostra o estado mais um × discreto para desfazer — a assimetria
          é de propósito: pagar é o que se faz todo dia, desfazer é conserto de
          engano.

          O × só aparece no hover ou no foco, como o botão de excluir da linha.
          Botão de desfazer sempre visível ao lado de cada conta paga viraria um
          campo minado numa coluna que se percorre com o olho.
        */}
        {custo.statusPagamento === 'pago' ? (
          <span className="flex items-center gap-1">
            <Etiqueta tom="pronto" comPonto>
              {ROTULO_STATUS_PAGAMENTO.pago}
            </Etiqueta>
            {podeEditar ? (
              <button
                type="button"
                onClick={() => aoEditar({ statusPagamento: 'pendente' })}
                aria-label={`Desfazer o pagamento de ${daLinha}`}
                title="Voltar para pendente (não apaga o valor)"
                className={cn(
                  'alvo-de-toque px-0.5 text-tinta3 opacity-0 transition-opacity',
                  'hover:text-negativo group-hover:opacity-100 focus:opacity-100',
                )}
              >
                ×
              </button>
            ) : null}
          </span>
        ) : podeEditar ? (
          <button
            type="button"
            onClick={() => {
              const precisaPreencher = !ehPercentual && custo.valorRealizadoCentavos === null
              aoEditar({
                statusPagamento: 'pago',
                ...(precisaPreencher && { valorRealizadoCentavos: custo.valorOrcadoCentavos }),
              })
            }}
            title={
              ehPercentual || custo.valorRealizadoCentavos !== null
                ? 'Marcar como pago'
                : 'Marcar como pago e preencher com o previsto'
            }
            className={cn(
              'alvo-de-toque whitespace-nowrap rounded-full border border-atencao/40 px-2 py-[3px]',
              'text-2xs font-medium leading-none text-atencao',
              'transition-colors duration-[var(--dur-1)] hover:border-acento hover:text-acento',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
            )}
          >
            Pagar
          </button>
        ) : (
          <Etiqueta tom="atencao" comPonto>
            {ROTULO_STATUS_PAGAMENTO.pendente}
          </Etiqueta>
        )}
      </td>

      <td className="px-1 text-right">
        {podeEditar ? (
          <button
            type="button"
            onClick={aoExcluir}
            aria-label={`Excluir ${custo.descricao}`}
            className="px-1.5 text-tinta3 opacity-0 hover:text-negativo group-hover:opacity-100 focus:opacity-100"
          >
            ×
          </button>
        ) : null}
      </td>
    </tr>
  )
}

/**
 * O custo como cartão, no celular.
 *
 * Reusa as MESMAS células da tabela — editar aqui salva pelo mesmo hook, com a
 * mesma atualização otimista. O que muda é só o arranjo: rótulo à esquerda,
 * campo à direita, um por linha, em vez de colunas que não cabem em 390px.
 */
function CartaoDeCusto({
  custo,
  indice,
  total,
  podeEditar,
  opcoesDeCategoria,
  opcoesDePessoa,
  pessoas,
  receitaBrutaRealizada,
  aoEditar,
  aoExcluir,
  aoMover,
}: {
  custo: CustoVisivel
  indice: number
  total: number
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  opcoesDePessoa: Array<{ valor: string; rotulo: string }>
  pessoas: PessoaParaSelecao[]
  receitaBrutaRealizada: number
  aoEditar: (mudanca: EntradaAtualizarCusto) => void
  aoExcluir: () => void
  aoMover: (direcao: -1 | 1) => void
}) {
  const ehPercentual = custo.tipoValor === 'percentual'
  const daLinha = custo.descricao.trim() || `linha ${indice + 1}`

  return (
    <li className="rounded-[var(--raio-grande)] border border-linha bg-elevado p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={!podeEditar}
          onClick={() =>
            aoEditar({ statusPagamento: custo.statusPagamento === 'pago' ? 'pendente' : 'pago' })
          }
          className="alvo-de-toque disabled:cursor-default"
          title={custo.statusPagamento === 'pago' ? 'Marcar como pendente' : 'Marcar como pago'}
        >
          <Etiqueta tom={custo.statusPagamento === 'pago' ? 'neutro' : 'atencao'} comPonto>
            {ROTULO_STATUS_PAGAMENTO[custo.statusPagamento]}
          </Etiqueta>
        </button>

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
            coluna="categoria"
            rotulo={`Categoria de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.categoriaId}
            opcoes={opcoesDeCategoria}
            aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Descrição">
          <CelulaTexto
            linha={indice}
            coluna="descricao"
            rotulo={`Descrição de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.descricao}
            placeholder="Descreva o custo"
            aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
            className="text-right"
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Pessoa">
          <CelulaSelecao
            linha={indice}
            coluna="pessoa"
            rotulo={`Pessoa de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.pessoaId}
            placeholder="—"
            opcoes={opcoesDePessoa}
            aoGravar={(valor) => {
              const escolhida = pessoas.find((pessoa) => pessoa.id === valor)
              const preencheValor =
                escolhida?.valorPadraoCentavos != null &&
                custo.valorOrcadoCentavos === 0 &&
                custo.tipoValor === 'fixo'
              aoEditar({
                pessoaId: valor,
                ...(preencheValor
                  ? { valorOrcadoCentavos: escolhida.valorPadraoCentavos as number }
                  : {}),
              })
            }}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Tipo">
          <CelulaSelecao
            linha={indice}
            coluna="tipo"
            rotulo={`Tipo de valor de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.tipoValor}
            opcoes={[
              { valor: 'fixo', rotulo: ROTULO_TIPO_VALOR.fixo },
              { valor: 'percentual', rotulo: ROTULO_TIPO_VALOR.percentual },
            ]}
            aoGravar={(valor) => valor && aoEditar({ tipoValor: valor as CustoVisivel['tipoValor'] })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo={ehPercentual ? 'Percentual' : ROTULO_CENARIO_CUSTO.orcado}>
          {ehPercentual ? (
            <CelulaValor
              linha={indice}
              coluna="orcado"
              rotulo={`Orçado de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.percentualBps}
              aoGravar={(valor) => aoEditar({ percentual: ((valor ?? 0) / 100).toFixed(2) })}
              className="text-acento"
            />
          ) : (
            <CelulaValor
              linha={indice}
              coluna="orcado"
              rotulo={`Orçado de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.valorOrcadoCentavos}
              aoGravar={(valor) => aoEditar({ valorOrcadoCentavos: valor ?? 0 })}
            />
          )}
        </CampoDoCartao>

        <CampoDoCartao rotulo={ROTULO_CENARIO_CUSTO.realizado}>
          {ehPercentual ? (
            <CelulaCalculada
              linha={indice}
              coluna="realizado"
              rotulo={`Realizado de ${daLinha}`}
              titulo={`${formatarPercentual(custo.percentualBps)} da receita realizada`}
            >
              <Valor centavos={aplicarBps(receitaBrutaRealizada, custo.percentualBps)} semSimbolo />
            </CelulaCalculada>
          ) : (
            <CelulaValor
              linha={indice}
              coluna="realizado"
              rotulo={`Realizado de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.valorRealizadoCentavos}
              permiteVazio
              aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
            />
          )}
        </CampoDoCartao>

        <CampoDoCartao rotulo="Vencimento">
          <CelulaData
            linha={indice}
            coluna="vencimento"
            rotulo={`Vencimento de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.dataVencimento}
            aoGravar={(valor) => aoEditar({ dataVencimento: valor })}
          />
        </CampoDoCartao>
      </div>
    </li>
  )
}
