/**
 * Orquestra: pega o contexto da organização, verifica o papel, abre transação e
 * chama o repository. Nenhuma query mora aqui.
 *
 * Todo service começa por `getContextoOrg()` ou `contextoComPermissao()`. É o
 * único caminho para descobrir o tenant (regra inviolável nº 4).
 */
import { comOrg } from '@/db/escopo'
import { conflito, naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as repositorio from '../repository/categoria.repo'
import {
  atualizarCategoria,
  NOME_CATEGORIA_VENDA_EXTERNA,
  criarCategoria,
  filtroCategorias,
  reordenarCategorias,
  type EntradaAtualizarCategoria,
  type EntradaCriarCategoria,
  type EntradaReordenarCategorias,
} from '../schema'
import type { CategoriaVisivel } from '../types'

export async function listar(filtroBruto: unknown = {}): Promise<CategoriaVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroCategorias.parse(filtroBruto)
  return comOrg(contexto.organizacaoId, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, filtro),
  )
}

export async function criar(entradaBruta: EntradaCriarCategoria): Promise<CategoriaVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = criarCategoria.parse(entradaBruta)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, entrada.natureza)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      natureza: entrada.natureza,
      cor: entrada.cor ?? null,
      ehBilheteria: entrada.ehBilheteria,
      uso: entrada.uso,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criada) throw naoEncontrado('categoria')
    return criada
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarCategoria,
): Promise<CategoriaVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = atualizarCategoria.parse(entradaBruta)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      nome: entrada.nome,
      ...(entrada.cor !== undefined && { cor: entrada.cor ?? null }),
      ...(entrada.ehBilheteria !== undefined && { ehBilheteria: entrada.ehBilheteria }),
      ...(entrada.uso !== undefined && { uso: entrada.uso }),
      ativo: entrada.ativo,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('categoria')
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('categoria')
    return atual
  })
}

/**
 * Categoria em uso não é excluída: seria apagar a classificação de custos
 * históricos e mudar relatório de evento já fechado. Vira inativa, some das
 * listas de seleção e continua nomeando o que já existe.
 */
/**
 * Devolve a categoria de vendas externas, criando-a se ainda não existir.
 *
 * Idempotente de propósito: é chamada toda vez que a aba de vendas carrega, e
 * precisa ser barata e segura de repetir. A unicidade real está no índice
 * `categoria_org_nome_natureza_idx` — o SELECT antes do INSERT é conveniência,
 * não garantia. Se duas abas abrirem ao mesmo tempo, o banco recusa a segunda e
 * a releitura devolve a que venceu.
 */
export async function garantirCategoriaDeVendaExterna(): Promise<CategoriaVisivel> {
  const contexto = await contextoComPermissao('editar_dados')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const existentes = await repositorio.listar(contexto.organizacaoId, tx, {
      natureza: 'receita',
      incluirInativas: true,
    })
    const achada = existentes.find(
      (categoria) => categoria.nome === NOME_CATEGORIA_VENDA_EXTERNA,
    )
    if (achada) return achada

    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, 'receita')
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: NOME_CATEGORIA_VENDA_EXTERNA,
      natureza: 'receita',
      // NÃO é bilheteria: camarote e pacote não entram no ticket médio, que é
      // bilheteria dividida por pagante.
      ehBilheteria: false,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criada) throw naoEncontrado('categoria')
    return criada
  })
}

export async function excluir(id: string): Promise<{ excluida: boolean; desativada: boolean }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('categoria')

    /*
     * A categoria de vendas externas não se apaga enquanto tiver venda.
     *
     * A regra geral (desativar em vez de excluir quando em uso) já impediria a
     * perda de dado, mas deixaria a categoria INATIVA — e a aba de vendas
     * passaria a lançar em lugar nenhum. A mensagem explícita evita o suporte
     * de "sumiu a aba de vendas".
     */
    if (atual.nome === NOME_CATEGORIA_VENDA_EXTERNA && atual.emUso > 0) {
      throw conflito(
        'Esta categoria guarda as vendas externas já registradas e não pode ser removida. ' +
          'Apague as vendas primeiro, na aba do evento.',
      )
    }

    if (atual.emUso > 0) {
      await repositorio.atualizar(contexto.organizacaoId, tx, id, {
        ativo: false,
        atualizadoPor: contexto.usuarioId,
      })
      return { excluida: false, desativada: true }
    }

    await repositorio.excluir(contexto.organizacaoId, tx, id)
    return { excluida: true, desativada: false }
  })
}

export async function reordenar(entradaBruta: EntradaReordenarCategorias): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = reordenarCategorias.parse(entradaBruta)

  await comOrg(contexto.organizacaoId, async (tx) => {
    const validos = await repositorio.idsValidos(
      contexto.organizacaoId,
      tx,
      entrada.ids,
      entrada.natureza,
    )
    if (validos !== entrada.ids.length) {
      throw regraDeNegocio('a lista de categorias mudou; recarregue a página e tente de novo')
    }
    await repositorio.gravarOrdem(contexto.organizacaoId, tx, entrada.ids, contexto.usuarioId)
  })
}

/**
 * Criação em lote, usada pelo seed e pelo onboarding da organização.
 * Ignora silenciosamente o que já existe: rodar duas vezes não pode quebrar.
 */
export async function garantirPadroes(
  padroes: Array<{ nome: string; natureza: 'custo' | 'receita' }>,
): Promise<number> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const existentes = await repositorio.listar(contexto.organizacaoId, tx, {
      incluirInativas: true,
    })
    const chave = (nome: string, natureza: string) => `${natureza}:${nome.toLowerCase()}`
    const jaTem = new Set(existentes.map((c) => chave(c.nome, c.natureza)))

    let criadas = 0
    for (const padrao of padroes) {
      if (jaTem.has(chave(padrao.nome, padrao.natureza))) continue
      const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, padrao.natureza)
      await repositorio.inserir(contexto.organizacaoId, tx, {
        nome: padrao.nome,
        natureza: padrao.natureza,
        ordem,
        criadoPor: contexto.usuarioId,
      })
      criadas += 1
    }
    return criadas
  })
}

/** Usado por custos e receitas para validar a categoria escolhida na linha. */
export async function existeComNatureza(
  id: string,
  natureza: 'custo' | 'receita',
): Promise<boolean> {
  const contexto = await getContextoOrg()
  return comOrg(contexto.organizacaoId, async (tx) => {
    const total = await repositorio.idsValidos(contexto.organizacaoId, tx, [id], natureza)
    if (total === 0) throw conflito('essa categoria não existe mais')
    return true
  })
}
