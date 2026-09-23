import { comOrg } from '@/db/escopo'
import { conflito, naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { bpsDePercentual } from '@/lib/money'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as repositorio from '../repository/canal.repo'
import {
  atualizarCanal,
  criarCanal,
  filtroCanais,
  reordenarCanais,
  type EntradaAtualizarCanal,
  type EntradaCriarCanal,
  type EntradaReordenarCanais,
} from '../schema'
import type { CanalVisivel } from '../types'

export async function listar(filtroBruto: unknown = {}): Promise<CanalVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroCanais.parse(filtroBruto)
  return comOrg(contexto.organizacaoId, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, filtro),
  )
}

export async function criar(entradaBruta: EntradaCriarCanal): Promise<CanalVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = criarCanal.parse(entradaBruta)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      tipo: entrada.tipo,
      // Canal de divulgação não vende, então não cobra taxa.
      taxaBps: entrada.tipo === 'venda' ? bpsDePercentual(entrada.taxa) : 0,
      instagram: entrada.instagram,
      telefone: entrada.telefone,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('canal')
    return criado
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarCanal,
): Promise<CanalVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = atualizarCanal.parse(entradaBruta)

  return comOrg(contexto.organizacaoId, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      nome: entrada.nome,
      tipo: entrada.tipo,
      taxaBps:
        entrada.tipo === 'divulgacao'
          ? 0
          : entrada.taxa !== undefined
            ? bpsDePercentual(entrada.taxa)
            : undefined,
      instagram: entrada.instagram,
      telefone: entrada.telefone,
      ativo: entrada.ativo,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('canal')
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('canal')
    return atual
  })
}

/** Canal com post ou receita vira inativo em vez de sumir do histórico. */
export async function excluir(id: string): Promise<{ excluido: boolean; desativado: boolean }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('canal')

    if (atual.emUso > 0) {
      await repositorio.atualizar(contexto.organizacaoId, tx, id, {
        ativo: false,
        atualizadoPor: contexto.usuarioId,
      })
      return { excluido: false, desativado: true }
    }

    await repositorio.excluir(contexto.organizacaoId, tx, id)
    return { excluido: true, desativado: false }
  })
}

export async function reordenar(entradaBruta: EntradaReordenarCanais): Promise<void> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = reordenarCanais.parse(entradaBruta)

  await comOrg(contexto.organizacaoId, async (tx) => {
    const validos = await repositorio.contarIds(contexto.organizacaoId, tx, entrada.ids)
    if (validos !== entrada.ids.length) {
      throw regraDeNegocio('a lista de canais mudou; recarregue a página e tente de novo')
    }
    await repositorio.gravarOrdem(contexto.organizacaoId, tx, entrada.ids, contexto.usuarioId)
  })
}

export async function garantirPadroes(nomes: string[]): Promise<number> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto.organizacaoId, async (tx) => {
    const existentes = await repositorio.listar(contexto.organizacaoId, tx, {
      incluirInativos: true,
    })
    const jaTem = new Set(existentes.map((canal) => canal.nome.toLowerCase()))

    let criados = 0
    for (const nome of nomes) {
      if (jaTem.has(nome.toLowerCase())) continue
      const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx)
      await repositorio.inserir(contexto.organizacaoId, tx, {
        nome,
        // Canal padrao nasce sem contato: quem sabe o @ da casa e o usuario.
        instagram: null,
        telefone: null,
        ordem,
        criadoPor: contexto.usuarioId,
      })
      criados += 1
    }
    return criados
  })
}

/**
 * Usado pelo cronograma para validar o canal escolhido no post.
 *
 * Mesmo desenho de `categorias.existeComNatureza`: quem precisa checar chama o
 * SERVICE do dono do dado, nunca o repository dele (regra nº 2).
 */
export async function exigirAtivo(id: string): Promise<void> {
  const contexto = await getContextoOrg()
  await comOrg(contexto.organizacaoId, async (tx) => {
    const total = await repositorio.contarIds(contexto.organizacaoId, tx, [id])
    if (total === 0) throw conflito('esse canal não existe mais')
  })
}
