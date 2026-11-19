import { comOrg } from '@/db/escopo'
import { conflito, naoEncontrado } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import { dadosAnonimizados, normalizarInstagram, normalizarTelefone } from '../domain/pessoa'
import * as repositorio from '../repository/pessoa.repo'
import {
  atualizarPessoa,
  criarPessoa,
  filtroPessoas,
  type EntradaAtualizarPessoa,
  type EntradaCriarPessoa,
} from '../schema'
import type { PessoaParaSelecao, PessoaVisivel, ResultadoExclusao } from '../types'

export async function listar(filtroBruto: unknown = {}): Promise<PessoaVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroPessoas.parse(filtroBruto)
  return comOrg(contexto, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, filtro),
  )
}

export async function listarParaSelecao(): Promise<PessoaParaSelecao[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) =>
    repositorio.paraSelecao(contexto.organizacaoId, tx),
  )
}

export async function obter(id: string): Promise<PessoaVisivel> {
  const contexto = await getContextoOrg()
  const encontrada = await comOrg(contexto, (tx) =>
    repositorio.porId(contexto.organizacaoId, tx, id),
  )
  if (!encontrada) throw naoEncontrado('pessoa')
  return encontrada
}

/**
 * Confere que a pessoa existe NESTA organização, antes de outro módulo gravar
 * uma referência a ela (custo). O banco também recusa (chave composta em
 * constraints.sql); conferir aqui é para a tela receber uma frase, não um erro.
 * Chamar ANTES de abrir a transação de quem chama — esta abre a sua.
 */
export async function exigirDaOrganizacao(id: string): Promise<void> {
  const contexto = await getContextoOrg()
  const encontrada = await comOrg(contexto, (tx) =>
    repositorio.porId(contexto.organizacaoId, tx, id),
  )
  if (!encontrada) throw conflito('essa pessoa não existe mais; escolha outra')
}

export async function criar(entradaBruta: EntradaCriarPessoa): Promise<PessoaVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = criarPessoa.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      tipos: entrada.tipos,
      telefone: normalizarTelefone(entrada.telefone),
      email: entrada.email,
      instagram: normalizarInstagram(entrada.instagram),
      valorPadraoCentavos: entrada.valorPadraoCentavos,
      chavePix: entrada.chavePix,
      observacoes: entrada.observacoes,
      criadoPor: contexto.usuarioId,
    })
    const criada = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criada) throw naoEncontrado('pessoa')
    return criada
  })
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarPessoa,
): Promise<PessoaVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = atualizarPessoa.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(entrada.nome !== undefined && { nome: entrada.nome }),
      ...(entrada.tipos !== undefined && { tipos: entrada.tipos }),
      ...(entrada.telefone !== undefined && { telefone: normalizarTelefone(entrada.telefone) }),
      ...(entrada.email !== undefined && { email: entrada.email }),
      ...(entrada.instagram !== undefined && {
        instagram: normalizarInstagram(entrada.instagram),
      }),
      ...(entrada.valorPadraoCentavos !== undefined && {
        valorPadraoCentavos: entrada.valorPadraoCentavos,
      }),
      ...(entrada.chavePix !== undefined && { chavePix: entrada.chavePix }),
      ...(entrada.observacoes !== undefined && { observacoes: entrada.observacoes }),
      ...(entrada.ativo !== undefined && { ativo: entrada.ativo }),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('pessoa')
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('pessoa')
    return atual
  })
}

/**
 * Exclusão com LGPD levada a sério (seção 5).
 *
 * Sem vínculo em custo de evento, a linha some do banco de verdade.
 *
 * Com vínculo, apagar destruiria o histórico financeiro de eventos já
 * fechados — então o registro é ANONIMIZADO: nome, telefone, e-mail,
 * Instagram, Pix e observações são zerados de forma irreversível. O que
 * sobra é uma linha sem pessoa, só para o custo antigo continuar tendo a
 * quem apontar. Não é ocultar: o dado pessoal deixa de existir.
 *
 * A interface diz qual dos dois aconteceu — o titular tem direito de saber.
 */
export async function excluir(id: string): Promise<ResultadoExclusao> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('pessoa')

    if (atual.emUso === 0) {
      await repositorio.excluir(contexto.organizacaoId, tx, id)
      return { acao: 'excluida' } as const
    }

    await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...dadosAnonimizados(),
      tipos: ['outro'],
      atualizadoPor: contexto.usuarioId,
    })
    return { acao: 'anonimizada', vinculos: atual.emUso } as const
  })
}

/** Usado pelo seed. Idempotente por nome. */
export async function garantirPadroes(pessoas: EntradaCriarPessoa[]): Promise<number> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')

  return comOrg(contexto, async (tx) => {
    const existentes = await repositorio.listar(contexto.organizacaoId, tx, {
      incluirInativas: true,
    })
    const jaTem = new Set(existentes.map((p) => p.nome.toLowerCase()))

    let criadas = 0
    for (const entrada of pessoas) {
      if (jaTem.has(entrada.nome.toLowerCase())) continue
      await repositorio.inserir(contexto.organizacaoId, tx, {
        nome: entrada.nome,
        tipos: entrada.tipos,
        telefone: normalizarTelefone(entrada.telefone),
        email: entrada.email,
        instagram: normalizarInstagram(entrada.instagram),
        valorPadraoCentavos: entrada.valorPadraoCentavos,
        chavePix: entrada.chavePix,
        observacoes: entrada.observacoes,
        criadoPor: contexto.usuarioId,
      })
      criadas += 1
    }
    return criadas
  })
}
