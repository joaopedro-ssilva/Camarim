import { comOrg } from '@/db/escopo'
import { hojeISO } from '@/lib/dates'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { bpsDePercentual } from '@/lib/money'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDePessoas from '@/modules/pessoas/service/pessoa.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import { devidoDoPercentual, pagamentoQuita, restanteDaConta } from '../domain/pagamento'
import * as repositorio from '../repository/custo.repo'
import {
  atualizarCusto,
  criarCusto,
  marcarPagamento,
  registrarPagamento as contratoRegistrarPagamento,
  reordenarCustos,
  type EntradaAtualizarCusto,
  type EntradaCriarCusto,
  type EntradaMarcarPagamento,
  type EntradaRegistrarPagamento,
  type EntradaReordenarCustos,
} from '../schema'
import type { CustoVisivel, PendenciaVisivel } from '../types'

export async function listarDoEvento(eventoId: string): Promise<CustoVisivel[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, (tx) =>
    repositorio.listarDoEvento(contexto.organizacaoId, tx, eventoId),
  )
}

/**
 * Contas a pagar. `eventoId` restringe à aba do evento; sem ele, é a visão da
 * organização inteira que o dashboard usa.
 */
export async function listarPendencias(eventoId?: string): Promise<PendenciaVisivel[]> {
  const contexto = await getContextoOrg()
  const pendencias = await comOrg(contexto, (tx) =>
    repositorio.pendencias(contexto.organizacaoId, tx, eventoId),
  )

  /*
   * O custo percentual vinha com zero em aberto, e o total do Início e da fila
   * saía menor do que a dívida real. A base é a receita da festa de cada um.
   */
  const percentuais = pendencias.filter((conta) => conta.tipoValor === 'percentual')
  if (percentuais.length === 0) return pendencias
  const receitas = await servicoDeReceitas.totaisPorEvento([
    ...new Set(percentuais.map((conta) => conta.eventoId)),
  ])
  return pendencias.map((conta) => {
    if (conta.tipoValor !== 'percentual') return conta
    const base = receitas.get(conta.eventoId)
    const devido = devidoDoPercentual(conta.percentualBps, base?.realizado ?? 0, base?.previsto ?? 0)
    return { ...conta, valorEmAbertoCentavos: Math.max(0, devido - (conta.valorPagoCentavos ?? 0)) }
  })
}

export async function criar(entradaBruta: EntradaCriarCusto): Promise<CustoVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = criarCusto.parse(entradaBruta)

  // Valida a categoria ANTES de abrir a transação: o serviço de categorias abre
  // a sua própria, e transação aninhada em conexões diferentes só desperdiça
  // conexão do pool.
  await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'custo')
  if (entrada.pessoaId) await servicoDePessoas.exigirDaOrganizacao(entrada.pessoaId)

  return comOrg(contexto, async (tx) => {
    const ordem = await repositorio.proximaOrdem(contexto.organizacaoId, tx, entrada.eventoId)
    const id = await repositorio.inserir(contexto.organizacaoId, tx, {
      eventoId: entrada.eventoId,
      categoriaId: entrada.categoriaId,
      pessoaId: entrada.pessoaId,
      descricao: entrada.descricao,
      tipoValor: entrada.tipoValor,
      valorOrcadoCentavos: entrada.valorOrcadoCentavos,
      percentualBps: bpsDePercentual(entrada.percentual),
      dataVencimento: entrada.dataVencimento,
      ordem,
      criadoPor: contexto.usuarioId,
    })
    const criado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!criado) throw naoEncontrado('custo')
    return criado
  })
}

/**
 * PATCH da linha isolada — é o que a grade dispara a cada célula editada.
 *
 * Duas coerências garantidas aqui, e não na interface:
 *
 *  1. `pago` sem data de pagamento recebe a data de hoje no fuso da
 *     organização; voltar para `pendente` limpa a data. O banco tem CHECK
 *     equivalente, mas erro de constraint não é mensagem para usuário.
 *  2. Trocar `tipoValor` zera o lado que deixou de valer. Uma linha que era
 *     percentual e virou fixa não pode continuar carregando 10% invisível.
 */
export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarCusto,
): Promise<CustoVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = atualizarCusto.parse(entradaBruta)

  if (entrada.categoriaId) {
    await servicoDeCategorias.existeComNatureza(entrada.categoriaId, 'custo')
  }
  if (entrada.pessoaId) await servicoDePessoas.exigirDaOrganizacao(entrada.pessoaId)

  /*
   * Quitar um custo percentual precisa da receita da festa, e o serviço de
   * receitas abre a própria transação: lê antes, fora desta.
   */
  let devidoPercentual: number | null = null
  if (entrada.statusPagamento === 'pago') {
    const antes = await comOrg(contexto, (tx) => repositorio.porId(contexto.organizacaoId, tx, id))
    if (antes?.tipoValor === 'percentual') {
      const base = (await servicoDeReceitas.totaisPorEvento([antes.eventoId])).get(antes.eventoId)
      devidoPercentual = devidoDoPercentual(
        antes.percentualBps,
        base?.realizado ?? 0,
        base?.previsto ?? 0,
      )
    }
  }

  return comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('custo')

    const alteracoes: repositorio.AlteracoesCusto = {}

    if (entrada.categoriaId !== undefined) alteracoes.categoriaId = entrada.categoriaId
    if (entrada.pessoaId !== undefined) alteracoes.pessoaId = entrada.pessoaId
    if (entrada.descricao !== undefined) alteracoes.descricao = entrada.descricao
    if (entrada.valorOrcadoCentavos !== undefined) {
      alteracoes.valorOrcadoCentavos = entrada.valorOrcadoCentavos
    }
    if (entrada.percentual !== undefined) {
      alteracoes.percentualBps = bpsDePercentual(entrada.percentual)
    }
    if (entrada.valorRealizadoCentavos !== undefined) {
      alteracoes.valorRealizadoCentavos = entrada.valorRealizadoCentavos
    }
    if (entrada.dataVencimento !== undefined) alteracoes.dataVencimento = entrada.dataVencimento

    if (entrada.tipoValor !== undefined && entrada.tipoValor !== atual.tipoValor) {
      alteracoes.tipoValor = entrada.tipoValor
      if (entrada.tipoValor === 'fixo') {
        alteracoes.percentualBps = 0
      } else {
        alteracoes.valorOrcadoCentavos = 0
        // Custo percentual não tem realizado digitado: ele é calculado sobre a
        // receita realizada. Ver relatorios/domain/calculos.ts.
        alteracoes.valorRealizadoCentavos = null
      }
    }

    const novoStatus = entrada.statusPagamento ?? atual.statusPagamento
    if (entrada.statusPagamento !== undefined || entrada.dataPagamento !== undefined) {
      await repositorio.travar(contexto.organizacaoId, tx, id)
      if (novoStatus === 'pago') {
        const dia = entrada.dataPagamento ?? atual.dataPagamento ?? hojeISO(contexto.timezone)
        alteracoes.statusPagamento = 'pago'
        alteracoes.dataPagamento = dia

        if (atual.statusPagamento !== 'pago') {
          // Pagar em um clique quita o que FALTA, e os parciais continuam no
          // livro. No percentual, o devido é o da receita da festa.
          const restante =
            atual.tipoValor === 'percentual'
              ? Math.max(0, (devidoPercentual ?? 0) - (atual.valorPagoCentavos ?? 0))
              : restanteDaConta(atual, atual.valorPagoCentavos ?? 0)
          if (restante !== null && restante > 0) {
            await repositorio.inserirPagamento(contexto.organizacaoId, tx, id, {
              valorCentavos: restante,
              dia,
              forma: null,
              comprovanteNome: null,
              quita: true,
              criadoPor: contexto.usuarioId,
            })
          }
        } else {
          await repositorio.moverQuitacao(contexto.organizacaoId, tx, id, dia, contexto.usuarioId)
        }
      } else {
        alteracoes.statusPagamento = 'pendente'
        alteracoes.dataPagamento = null
        // Voltar para "em aberto" desfaz o ÚLTIMO passo: quem desmarca está
        // corrigindo o clique que quitou, e o sinal pago na terça continua pago.
        if (atual.statusPagamento === 'pago') {
          await repositorio.excluirQuitacao(contexto.organizacaoId, tx, id)
        }
      }
    }

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...alteracoes,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('custo')

    const atualizado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atualizado) throw naoEncontrado('custo')
    return atualizado
  })
}

/** Marcar como pago em um clique (seção 8). Data de hoje, editável depois. */
export async function marcarComoPago(
  id: string,
  entradaBruta: EntradaMarcarPagamento,
): Promise<CustoVisivel> {
  const entrada = marcarPagamento.parse(entradaBruta)
  return atualizar(id, {
    statusPagamento: entrada.pago ? 'pago' : 'pendente',
    ...(entrada.dataPagamento !== undefined && { dataPagamento: entrada.dataPagamento }),
  })
}

/**
 * Registrar pagamento: valor, data, forma e comprovante.
 *
 * Cada chamada é uma LINHA nova no livro: metade no Pix na terça e metade em
 * dinheiro na festa ficam as duas, com data e forma próprias. Se quita (a tela
 * disse que sim, ou o total de um custo fixo alcançou o devido), a conta vira
 * `pago`; senão continua em aberto com o restante.
 *
 * O comprovante é PRÉ-ESTRUTURA: só o nome do arquivo é gravado, porque upload
 * está fora do MVP. Ver `custos/comprovante.ts`.
 */
export async function registrarPagamento(
  id: string,
  entradaBruta: EntradaRegistrarPagamento,
): Promise<CustoVisivel> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = contratoRegistrarPagamento.parse(entradaBruta)

  return comOrg(contexto, async (tx) => {
    if (!(await repositorio.travar(contexto.organizacaoId, tx, id))) throw naoEncontrado('custo')
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('custo')
    if (atual.statusPagamento === 'pago') {
      throw regraDeNegocio('esta conta já está paga; volte-a para em aberto antes de pagar de novo')
    }

    const quita = pagamentoQuita(
      atual,
      atual.valorPagoCentavos ?? 0,
      entrada.valorCentavos,
      entrada.quitar,
    )
    await repositorio.inserirPagamento(contexto.organizacaoId, tx, id, {
      valorCentavos: entrada.valorCentavos,
      dia: entrada.dataPagamento,
      forma: entrada.formaPagamento,
      comprovanteNome: entrada.comprovanteNome,
      quita,
      criadoPor: contexto.usuarioId,
    })

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(quita
        ? { statusPagamento: 'pago' as const, dataPagamento: entrada.dataPagamento }
        : {}),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('custo')

    const atualizado = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atualizado) throw naoEncontrado('custo')
    return atualizado
  })
}

/**
 * Apaga UM lançamento do livro (digitou errado, o Pix voltou). Conta que estava
 * quitada reabre: sem aquele dinheiro, ela não está mais paga por inteiro.
 */
export async function excluirPagamento(pagamentoId: string): Promise<CustoVisivel> {
  const contexto = await contextoComPermissao('editar_evento')

  return comOrg(contexto, async (tx) => {
    const custoId = await repositorio.custoDoPagamento(contexto.organizacaoId, tx, pagamentoId)
    if (!custoId) throw naoEncontrado('pagamento')
    if (!(await repositorio.travar(contexto.organizacaoId, tx, custoId))) {
      throw naoEncontrado('custo')
    }

    const removeu = await repositorio.excluirPagamento(contexto.organizacaoId, tx, pagamentoId)
    if (!removeu) throw naoEncontrado('pagamento')
    await repositorio.reabrirLancamentos(contexto.organizacaoId, tx, custoId, contexto.usuarioId)
    await repositorio.atualizar(contexto.organizacaoId, tx, custoId, {
      statusPagamento: 'pendente',
      dataPagamento: null,
      atualizadoPor: contexto.usuarioId,
    })

    const atualizado = await repositorio.porId(contexto.organizacaoId, tx, custoId)
    if (!atualizado) throw naoEncontrado('custo')
    return atualizado
  })
}

export async function excluir(id: string): Promise<void> {
  const contexto = await contextoComPermissao('editar_evento')
  await comOrg(contexto, async (tx) => {
    const removeu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!removeu) throw naoEncontrado('custo')
  })
}

export async function reordenar(entradaBruta: EntradaReordenarCustos): Promise<void> {
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = reordenarCustos.parse(entradaBruta)

  await comOrg(contexto, async (tx) => {
    const validos = await repositorio.contarIdsDoEvento(
      contexto.organizacaoId,
      tx,
      entrada.eventoId,
      entrada.ids,
    )
    if (validos !== entrada.ids.length) {
      throw regraDeNegocio('a lista de custos mudou; recarregue a página e tente de novo')
    }
    await repositorio.gravarOrdem(
      contexto.organizacaoId,
      tx,
      entrada.eventoId,
      entrada.ids,
      contexto.usuarioId,
    )
  })
}
