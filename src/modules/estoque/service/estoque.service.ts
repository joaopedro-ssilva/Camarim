/**
 * Orquestra o estoque: contexto, papel, transação e a regra do saldo.
 *
 * **O saldo nunca fica negativo.** Garrafa negativa não existe na prateleira: se
 * a conta não fecha, faltou lançar uma compra ou uma contagem, e a recusa diz
 * quanto o sistema acha que há. Toda escrita trava o item (`travarItens`) antes
 * de ler o saldo, senão dois celulares tirariam a mesma garrafa ao mesmo tempo.
 *
 * Quem pode o quê:
 *  - cadastro de item: `gerenciar_cadastros`;
 *  - compra, perda e contagem (o estoque da produtora): `editar_dados`;
 *  - folha da festa: `editar_evento`. O editor restrito entra aqui — é quem está
 *    lá no fim da noite —, e o banco confere que ele é editor DAQUELE evento.
 */
import { comOrg } from '@/db/escopo'
import { dataISODeInstante } from '@/lib/dates'
import { conflito, naoEncontrado, regraDeNegocio, semPermissao } from '@/lib/erros'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import {
  comUnidade,
  diferencaDaContagem,
  quantidadeComSinal,
  saldoDepoisDaFolha,
} from '../domain/estoque'
import * as repositorio from '../repository/estoque.repo'
import {
  atualizarItem as contratoAtualizarItem,
  criarItem as contratoCriarItem,
  filtroDeItens,
  registrarMovimento as contratoRegistrarMovimento,
  salvarFolha as contratoSalvarFolha,
  type EntradaAtualizarItem,
  type EntradaCriarItem,
  type EntradaRegistrarMovimento,
  type EntradaSalvarFolha,
} from '../schema'
import type { ItemVisivel, LinhaDaFolha, MovimentoVisivel } from '../types'

export async function listarItens(filtroBruto: unknown = {}): Promise<ItemVisivel[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroDeItens.parse(filtroBruto)
  return comOrg(contexto, (tx) => repositorio.listarItens(contexto.organizacaoId, tx, filtro))
}

export async function criarItem(entradaBruta: EntradaCriarItem): Promise<ItemVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = contratoCriarItem.parse(entradaBruta)
  return comOrg(contexto, async (tx) => {
    const id = await repositorio.inserirItem(contexto.organizacaoId, tx, {
      ...entrada,
      criadoPor: contexto.usuarioId,
    })
    const criado = await repositorio.itemPorId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('item')
    return criado
  })
}

export async function atualizarItem(
  id: string,
  entradaBruta: EntradaAtualizarItem,
): Promise<ItemVisivel> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  const entrada = contratoAtualizarItem.parse(entradaBruta)
  return comOrg(contexto, async (tx) => {
    const alterou = await repositorio.atualizarItem(contexto.organizacaoId, tx, id, {
      ...(entrada.nome !== undefined && { nome: entrada.nome }),
      ...(entrada.grupo !== undefined && { grupo: entrada.grupo }),
      ...(entrada.unidade !== undefined && { unidade: entrada.unidade }),
      ...(entrada.custoReferenciaCentavos !== undefined && {
        custoReferenciaCentavos: entrada.custoReferenciaCentavos,
      }),
      ...(entrada.estoqueMinimo !== undefined && { estoqueMinimo: entrada.estoqueMinimo }),
      ...(entrada.ativo !== undefined && { ativo: entrada.ativo }),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('item')
    const atualizado = await repositorio.itemPorId(contexto.organizacaoId, tx, id)
    if (!atualizado) throw naoEncontrado('item')
    return atualizado
  })
}

/**
 * Item com histórico é DESATIVADO, como categoria e local: apagar levaria junto o
 * livro, e com ele o consumo das festas passadas. Sem movimento, some de verdade.
 */
export async function excluirItem(id: string): Promise<{ excluido: boolean; desativado: boolean }> {
  const contexto = await contextoComPermissao('gerenciar_cadastros')
  return comOrg(contexto, async (tx) => {
    const atual = await repositorio.itemPorId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('item')
    if ((await repositorio.contarMovimentos(contexto.organizacaoId, tx, id)) > 0) {
      await repositorio.atualizarItem(contexto.organizacaoId, tx, id, {
        ativo: false,
        atualizadoPor: contexto.usuarioId,
      })
      return { excluido: false, desativado: true }
    }
    await repositorio.excluirItem(contexto.organizacaoId, tx, id)
    return { excluido: true, desativado: false }
  })
}

export async function movimentosDoItem(itemId: string): Promise<MovimentoVisivel[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, async (tx) => {
    const item = await repositorio.itemPorId(contexto.organizacaoId, tx, itemId)
    if (!item) throw naoEncontrado('item')
    return repositorio.movimentosDoItem(contexto.organizacaoId, tx, itemId)
  })
}

/** Tudo do estoque, ativos e inativos, para a exportação da organização. */
export async function paraExportacao(): Promise<{
  itens: ItemVisivel[]
  movimentos: MovimentoVisivel[]
}> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, async (tx) => ({
    itens: await repositorio.listarItens(contexto.organizacaoId, tx, { incluirInativos: true }),
    movimentos: await repositorio.todosOsMovimentos(contexto.organizacaoId, tx),
  }))
}

/** Compra, perda ou contagem. Devolve o item com o saldo novo. */
export async function registrarMovimento(
  entradaBruta: EntradaRegistrarMovimento,
): Promise<ItemVisivel> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = contratoRegistrarMovimento.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    await repositorio.travarItens(contexto.organizacaoId, tx, [entrada.itemId])
    const item = await repositorio.itemPorId(contexto.organizacaoId, tx, entrada.itemId)
    if (!item) throw conflito('esse item não existe mais; escolha outro')

    const quantidade =
      entrada.tipo === 'ajuste'
        ? diferencaDaContagem(item.saldo, entrada.contado)
        : quantidadeComSinal(entrada.tipo, entrada.quantidade)

    // Contagem que bateu não vira linha no livro: nada mudou.
    if (quantidade === 0) return item

    if (item.saldo + quantidade < 0) {
      throw regraDeNegocio(
        `há só ${comUnidade(item.saldo, item.unidade)} de ${item.nome}; lance uma compra ou uma contagem antes`,
      )
    }

    await repositorio.inserirMovimento(contexto.organizacaoId, tx, {
      itemId: item.id,
      tipo: entrada.tipo,
      quantidade,
      eventoId: null,
      dia: entrada.dia,
      observacao: entrada.observacao,
      criadoPor: contexto.usuarioId,
    })

    if (entrada.tipo === 'compra' && entrada.custoUnitarioCentavos !== null) {
      await repositorio.atualizarItem(contexto.organizacaoId, tx, item.id, {
        custoReferenciaCentavos: entrada.custoUnitarioCentavos,
        atualizadoPor: contexto.usuarioId,
      })
    }

    const atualizado = await repositorio.itemPorId(contexto.organizacaoId, tx, item.id)
    if (!atualizado) throw naoEncontrado('item')
    return atualizado
  })
}

/** Tirar uma linha do livro, desde que o saldo não fique negativo por isso. */
export async function excluirMovimento(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto, async (tx) => {
    const movimento = await repositorio.movimentoPorId(contexto.organizacaoId, tx, id)
    if (!movimento) throw naoEncontrado('movimento')
    await repositorio.travarItens(contexto.organizacaoId, tx, [movimento.itemId])
    const item = await repositorio.itemPorId(contexto.organizacaoId, tx, movimento.itemId)
    if (!item) throw naoEncontrado('item')
    if (item.saldo - movimento.quantidade < 0) {
      throw regraDeNegocio(
        `sem este lançamento, o saldo de ${item.nome} ficaria negativo; o que saiu depois dependia dele`,
      )
    }
    await repositorio.excluirMovimento(contexto.organizacaoId, tx, id)
  })
}

/**
 * A folha da festa: os itens ativos, mais os inativos que já têm linha aqui
 * (a festa antiga continua mostrando o que levou).
 */
export async function folhaDoEvento(eventoId: string): Promise<LinhaDaFolha[]> {
  const contexto = await getContextoOrg()
  await servicoDeEventos.obter(eventoId)
  return comOrg(contexto, async (tx) => {
    // Um depois do outro: comandos da MESMA transação não rodam em paralelo.
    const ativos = await repositorio.listarItens(contexto.organizacaoId, tx)
    const movimentos = await repositorio.movimentosDaFolha(contexto.organizacaoId, tx, eventoId)
    const faltam = [...new Set(movimentos.map((m) => m.itemId))].filter(
      (id) => !ativos.some((item) => item.id === id),
    )
    const inativos = await repositorio.itensPorIds(contexto.organizacaoId, tx, faltam)
    return [...ativos, ...inativos].map((item) => {
      const daFesta = daFolha(movimentos, item.id)
      return {
        itemId: item.id,
        nome: item.nome,
        grupo: item.grupo,
        unidade: item.unidade,
        saldo: item.saldo,
        levado: daFesta.levado,
        sobrou: daFesta.sobrou,
      }
    })
  })
}

function daFolha(
  movimentos: ReadonlyArray<{ itemId: string; tipo: 'uso' | 'sobra'; quantidade: number }>,
  itemId: string,
) {
  const doItem = movimentos.filter((movimento) => movimento.itemId === itemId)
  return {
    levado: Math.abs(doItem.find((movimento) => movimento.tipo === 'uso')?.quantidade ?? 0),
    sobrou: doItem.find((movimento) => movimento.tipo === 'sobra')?.quantidade ?? 0,
  }
}

/**
 * Grava a folha como ela está na tela: cada item tem no máximo uma linha de
 * `uso` e uma de `sobra` nesta festa, e salvar de novo CORRIGE essas linhas.
 * Somar por cima faria quem abriu a folha duas vezes contar a sobra em dobro.
 */
export async function salvarFolha(
  eventoId: string,
  entradaBruta: EntradaSalvarFolha,
): Promise<LinhaDaFolha[]> {
  const contexto = await contextoComPermissao('editar_evento')
  const { linhas } = contratoSalvarFolha.parse(entradaBruta)
  const evento = await servicoDeEventos.obter(eventoId)
  // Sem isto, o leitor restrito "salvaria" em silêncio: o RLS não recusa UPDATE e
  // DELETE, ele só não encontra a linha.
  if ((await servicoDeEventos.meuPapelNoEvento(eventoId)) !== 'editor') {
    throw semPermissao('editar a folha desta festa')
  }
  const dia = dataISODeInstante(evento.dataInicio, contexto.timezone)

  await comOrg(contexto, async (tx) => {
    const ids = linhas.map((linha) => linha.itemId)
    await repositorio.travarItens(contexto.organizacaoId, tx, ids)
    const itens = await repositorio.itensPorIds(contexto.organizacaoId, tx, ids)
    const movimentos = await repositorio.movimentosDaFolha(contexto.organizacaoId, tx, eventoId)

    for (const linha of linhas) {
      const item = itens.find((candidato) => candidato.id === linha.itemId)
      if (!item) throw conflito('um dos itens não existe mais; recarregue a folha')

      const antes = daFolha(movimentos, item.id)
      const saldoNovo = saldoDepoisDaFolha(item.saldo, antes, linha)
      if (saldoNovo < 0) {
        const disponivel = item.saldo + antes.levado - antes.sobrou
        throw regraDeNegocio(
          `${item.nome}: há só ${comUnidade(disponivel, item.unidade)} para levar; lance a compra antes`,
        )
      }

      for (const [tipo, valor] of [
        ['uso', linha.levado],
        ['sobra', linha.sobrou],
      ] as const) {
        const existente = movimentos.find((m) => m.itemId === item.id && m.tipo === tipo)
        const quantidade = quantidadeComSinal(tipo, valor)
        if (valor === 0) {
          if (existente) await repositorio.excluirMovimento(contexto.organizacaoId, tx, existente.id)
        } else if (!existente) {
          await repositorio.inserirMovimento(contexto.organizacaoId, tx, {
            itemId: item.id,
            tipo,
            quantidade,
            eventoId,
            dia,
            observacao: null,
            criadoPor: contexto.usuarioId,
          })
        } else if (existente.quantidade !== quantidade) {
          await repositorio.atualizarQuantidade(
            contexto.organizacaoId,
            tx,
            existente.id,
            quantidade,
            contexto.usuarioId,
          )
        }
      }
    }
  })

  return folhaDoEvento(eventoId)
}
