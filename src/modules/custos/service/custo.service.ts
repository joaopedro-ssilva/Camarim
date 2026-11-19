import { comOrg } from '@/db/escopo'
import { hojeISO } from '@/lib/dates'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { bpsDePercentual } from '@/lib/money'
import { contextoComPermissao, getContextoOrg } from '@/lib/tenant'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDePessoas from '@/modules/pessoas/service/pessoa.service'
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
  return comOrg(contexto, (tx) =>
    repositorio.pendencias(contexto.organizacaoId, tx, eventoId),
  )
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
      if (novoStatus === 'pago') {
        alteracoes.statusPagamento = 'pago'
        alteracoes.dataPagamento =
          entrada.dataPagamento ?? atual.dataPagamento ?? hojeISO(contexto.timezone)
        // Pagar em um clique quita o devido inteiro. Percentual não tem devido
        // digitado — o valor dele sai da receita, calculada no cliente.
        if (atual.statusPagamento !== 'pago' && atual.tipoValor === 'fixo') {
          alteracoes.valorPagoCentavos = atual.valorRealizadoCentavos ?? atual.valorOrcadoCentavos
        }
      } else {
        alteracoes.statusPagamento = 'pendente'
        alteracoes.dataPagamento = null
        // Voltar para "em aberto" desfaz o pagamento: quem desmarca está
        // corrigindo um clique errado, não registrando um estorno parcial.
        if (atual.statusPagamento === 'pago') {
          alteracoes.valorPagoCentavos = null
          alteracoes.formaPagamento = null
          alteracoes.comprovanteNome = null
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
 * O valor SOMA ao que já foi pago. Se quita (a tela disse que sim, ou o total
 * de um custo fixo alcançou o devido), a conta vira `pago` com a data
 * informada; senão continua em aberto com o parcial guardado — "o restante
 * continua em aberto nesta mesma conta".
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
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('custo')
    if (atual.statusPagamento === 'pago') {
      throw regraDeNegocio('esta conta já está paga; volte-a para em aberto antes de pagar de novo')
    }

    const pagoAntes = atual.valorPagoCentavos ?? 0
    const pagoAgora = pagoAntes + entrada.valorCentavos
    const devido =
      atual.tipoValor === 'fixo' ? (atual.valorRealizadoCentavos ?? atual.valorOrcadoCentavos) : null
    const quita = entrada.quitar || (devido !== null && pagoAgora >= devido)

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      valorPagoCentavos: pagoAgora,
      formaPagamento: entrada.formaPagamento,
      comprovanteNome: entrada.comprovanteNome ?? atual.comprovanteNome,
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
