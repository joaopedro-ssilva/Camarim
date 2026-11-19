import { comOrg } from '@/db/escopo'
import { conflito, naoEncontrado } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as repositorio from '../repository/local.repo'
import {
  atualizarLocal,
  criarLocal,
  filtroLocais,
  type EntradaAtualizarLocal,
  type EntradaCriarLocal,
  type FiltroLocais,
} from '../schema'
import type { LocalVisivel } from '../types'

export async function listar(filtroBruto: Partial<FiltroLocais> = {}): Promise<LocalVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroLocais.parse(filtroBruto)
  return comOrg(contexto, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, filtro),
  )
}

/**
 * Confere que o local existe NESTA organização, antes de o evento apontar para
 * ele. Mesma razão de `pessoas.exigirDaOrganizacao`: o banco recusa de qualquer
 * jeito (constraints.sql); aqui a recusa vira frase.
 */
export async function exigirDaOrganizacao(id: string): Promise<void> {
  const contexto = await getContextoOrg()
  const encontrado = await comOrg(contexto, (tx) =>
    repositorio.porId(contexto.organizacaoId, tx, id),
  )
  if (!encontrado) throw conflito('esse local não existe mais; escolha outro')
}

export async function criar(entradaBruta: EntradaCriarLocal): Promise<LocalVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = criarLocal.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      endereco: entrada.endereco,
      capacidade: entrada.capacidade,
      observacoes: entrada.observacoes,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('local')
    return criado
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarLocal,
): Promise<LocalVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = atualizarLocal.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(entrada.nome !== undefined && { nome: entrada.nome }),
      ...(entrada.endereco !== undefined && { endereco: entrada.endereco }),
      ...(entrada.capacidade !== undefined && { capacidade: entrada.capacidade }),
      ...(entrada.observacoes !== undefined && { observacoes: entrada.observacoes }),
      ...(entrada.ativo !== undefined && { ativo: entrada.ativo }),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('local')

    const atualizado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atualizado) throw naoEncontrado('local')
    return atualizado
  })
}

/**
 * Exclusão que não perde histórico.
 *
 * Local em uso é DESATIVADO, não apagado — a mesma regra de categoria e pessoa.
 * Apagar deixaria eventos passados sem lugar, e a FK é `restrict` justamente
 * para o banco recusar caso alguém tente por fora.
 *
 * Desativado some da lista de seleção do formulário mas continua aparecendo nos
 * eventos que já o usam: o histórico não muda porque a casa fechou.
 */
export async function excluir(id: string): Promise<{ excluido: boolean; desativado: boolean }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('local')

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
