import type { StatusEvento } from '@/modules/eventos/schema'
import type { FormaPagamento, StatusPagamento, TipoValorCusto } from './schema'

/**
 * Linha de custo como a grade a consome.
 *
 * `percentualBps` e não a string do banco: o cliente recalcula totais na hora,
 * e recalcular exige o número já convertido. `categoriaNome` e `pessoaNome` vêm
 * juntos para a grade não precisar de um segundo pedido só para escrever a
 * linha na tela.
 */
/** Uma vez em que dinheiro saiu do caixa para esta conta. */
export interface PagamentoVisivel {
  id: string
  valorCentavos: number
  /** Dia civil, 'AAAA-MM-DD'. */
  dia: string
  forma: FormaPagamento | null
  /** Este pagamento encerrou a conta. */
  quita: boolean
}

export interface CustoVisivel {
  id: string
  eventoId: string
  categoriaId: string
  categoriaNome: string
  /** Cor da categoria, para o ponto e o agrupamento em pastas. */
  categoriaCor: string | null
  pessoaId: string | null
  pessoaNome: string | null
  descricao: string
  tipoValor: TipoValorCusto
  valorOrcadoCentavos: number
  percentualBps: number
  valorRealizadoCentavos: number | null
  statusPagamento: StatusPagamento
  dataVencimento: string | null
  dataPagamento: string | null
  /** Soma de `pagamentos`, mantida pelo banco. Numa conta pendente, é o parcial. */
  valorPagoCentavos: number | null
  /** A forma do pagamento mais recente. */
  formaPagamento: FormaPagamento | null
  /** Nome do comprovante anexado (pré-estrutura: o arquivo ainda não sobe). */
  comprovanteNome: string | null
  ordem: number
  /** O livro desta conta, do mais antigo ao mais novo. */
  pagamentos: PagamentoVisivel[]
}

/** Linha de contas a pagar: o custo mais o evento a que pertence. */
export interface PendenciaVisivel extends CustoVisivel {
  eventoNome: string
  /** Slug da paleta, para o emblema na fila da organizacao. null = deriva do nome. */
  eventoCor: string | null
  eventoStatus: StatusEvento
  eventoDataInicio: Date
  /** O que efetivamente está em aberto, já resolvendo fixo x percentual. */
  valorEmAbertoCentavos: number
}
