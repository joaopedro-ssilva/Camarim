'use client'

import { useCallback, useMemo, useState } from 'react'
import { CLASSES_DA_COR, corDeIdentidade } from '@/lib/cores'

/**
 * Agrupamento por categoria, compartilhado pelas três telas que usam pasta:
 * custos, receitas e contas a pagar.
 *
 * ## Por que existe
 *
 * A grade de custos foi a primeira a ganhar pastas, com a lógica escrita dentro
 * dela. Ao levar o mesmo desenho para receitas e para contas a pagar, a escolha
 * era triplicar ~40 linhas de agrupamento ou extrair. Triplicado, o jeito de
 * divergirem é conhecido: alguém corrige a ordem numa e não nas outras, e a
 * mesma tela passa a ordenar diferente em abas vizinhas.
 *
 * ## O que é genérico e o que não é
 *
 * Genérico: agrupar preservando a ordem, guardar o índice ORIGINAL de cada item
 * e resolver nome e cor da categoria.
 *
 * Não é genérico: o subtotal. Custo soma orçado e realizado (com a parte
 * percentual calculada sobre a receita), receita soma previsto e recebido, e
 * conta a pagar soma o que está em aberto. Cada chamador calcula o seu a partir
 * de `grupo.itens` — tentar generalizar isso produziria uma função com quatro
 * parâmetros de callback, mais difícil de ler que as três somas.
 *
 * ## Por que o índice original viaja junto
 *
 * As células editáveis são endereçadas por índice no array PLANO (é assim que
 * Tab e as setas de ordem funcionam). Se o agrupamento renumerasse, a navegação
 * por teclado passaria a pular para a linha errada — bug que só aparece quando
 * a tela está agrupada, que é o padrão.
 */

/** Um item de grade que sabe a que categoria pertence. */
export interface ComCategoria {
  categoriaId: string
  categoriaNome: string
  categoriaCor: string | null
}

export interface GrupoDeCategoria<T> {
  categoriaId: string
  nome: string
  cor: string | null
  /** As classes da faixa tingida do cabeçalho do grupo. */
  faixa: string
  /** Cada item com o índice que ele tem no array plano. */
  itens: Array<{ item: T; indice: number }>
}

export function agruparPorCategoria<T extends ComCategoria>(
  itens: readonly T[],
): Array<GrupoDeCategoria<T>> {
  /*
   * `Map` e não objeto: `Map` garante ordem de INSERÇÃO. A ordem em que as
   * categorias aparecem passa a ser a ordem em que a primeira linha de cada uma
   * aparece na lista — que é a ordem que o usuário arrastou. Objeto simples não
   * promete isso para chave de texto.
   */
  const porCategoria = new Map<string, GrupoDeCategoria<T>>()

  itens.forEach((item, indice) => {
    const atual = porCategoria.get(item.categoriaId)
    if (atual) {
      atual.itens.push({ item, indice })
      return
    }
    porCategoria.set(item.categoriaId, {
      categoriaId: item.categoriaId,
      nome: item.categoriaNome,
      cor: item.categoriaCor,
      faixa: CLASSES_DA_COR[corDeIdentidade(item.categoriaCor, item.categoriaNome)].faixa,
      itens: [{ item, indice }],
    })
  })

  return [...porCategoria.values()]
}

/** A mesma coisa, memoizada. Atalho para o caso comum. */
export function useGrupos<T extends ComCategoria>(itens: readonly T[]) {
  return useMemo(() => agruparPorCategoria(itens), [itens])
}

/**
 * O estado de quais pastas estão fechadas.
 *
 * Guarda as FECHADAS, e não as abertas, porque o padrão é tudo aberto: um
 * conjunto vazio significa "nada escondido". Guardando as abertas, uma
 * categoria nova criada depois nasceria fechada sem ninguém ter pedido.
 */
export function useRecolhidas() {
  const [recolhidas, setRecolhidas] = useState<Set<string>>(() => new Set())

  /*
   * As funções são estáveis e o objeto devolvido é memoizado — e isso não é
   * zelo decorativo.
   *
   * A primeira versão devolvia um objeto literal novo a cada render, com
   * funções novas a cada render. Quem monta a lista de linhas num `useMemo` e
   * usa `estaRecolhida` dentro cai então numa escolha entre duas opções ruins:
   * listar o objeto como dependência (e o memo recalcula em TODO render, isto é,
   * não memoiza nada) ou listar só `recolhidas` e conviver com o aviso do
   * `react-hooks/exhaustive-deps` — que ali estaria certo, porque a função
   * capturada de fato muda.
   *
   * Com identidade estável, a dependência correta e o memo eficiente passam a
   * ser a mesma coisa. `alternar` usa a forma de função do `setState` para não
   * depender de `recolhidas`, senão ela mudaria de identidade a cada mudança.
   */
  const alternar = useCallback((id: string) => {
    setRecolhidas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(id)) proximas.delete(id)
      else proximas.add(id)
      return proximas
    })
  }, [])

  const fecharTodas = useCallback((ids: readonly string[]) => {
    setRecolhidas(new Set(ids))
  }, [])

  const abrirTodas = useCallback(() => {
    setRecolhidas(new Set())
  }, [])

  return useMemo(
    () => ({
      recolhidas,
      estaRecolhida: (id: string) => recolhidas.has(id),
      alternar,
      fecharTodas,
      abrirTodas,
    }),
    [recolhidas, alternar, fecharTodas, abrirTodas],
  )
}
