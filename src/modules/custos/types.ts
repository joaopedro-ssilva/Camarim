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
  /** O que já saiu do caixa. Numa conta pendente, é o pagamento parcial. */
  valorPagoCentavos: number | null
  formaPagamento: FormaPagamento | null
  /** Nome do comprovante anexado (pré-estrutura: o arquivo ainda não sobe). */
  comprovanteNome: string | null
  ordem: number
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
