'use client'

import { useState, type ReactNode } from 'react'
import { Etiqueta, Valor } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, EntradaValor } from '@/components/ui/campo'
import { IconeCalendario, IconeConfere } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'
import { Selecao } from '@/components/ui/selecao'
import { distanciaEmDias, formatarDataCurta } from '@/lib/dates'
import { centavosDeTexto, formatarBRL, formatarPercentual, textoDeCentavos } from '@/lib/money'
import { cn } from '@/lib/ui'
import { devidoDoPercentual } from '@/modules/custos/domain/pagamento'
import {
  FORMAS_PAGAMENTO,
  ROTULO_FORMA_PAGAMENTO,
  type FormaPagamento,
} from '@/modules/custos/schema'
import type { CustoVisivel, PagamentoVisivel } from '@/modules/custos/types'

/**
 * A linha de uma conta, o painel de pagamento e a conta de quanto esta em
 * aberto — as pecas que DUAS telas usam.
 *
 * Elas nasceram dentro da aba do evento. Quando a fila da organizacao apareceu,
 * copiar a linha teria sido mais rapido e teria produzido o pior tipo de bug
 * deste produto: duas telas que registram pagamento de maneiras que divergem
 * com o tempo. A mesma razao pela qual `grades/usar-custos.ts` existe.
 *
 * A diferenca entre as duas telas e UM campo: a conta da organizacao precisa
 * dizer de que festa ela e. Entra pela prop `evento`, que a aba do evento
 * deixa vazia porque ali a resposta e o titulo da pagina.
 */

export interface Pagamento {
  valorCentavos: number
  dataPagamento: string
  formaPagamento: FormaPagamento | null
  /** Sempre null enquanto nao houver upload. Ver RegistrarPagamento. */
  comprovanteNome: string | null
  quitar: boolean
}

/**
 * O que a linha precisa saber de uma conta. Um custo de evento encaixa inteiro; um
 * mês de custo fixo monta só isto, e as duas passam pela mesma linha e pelo mesmo
 * painel de pagamento.
 */
export type ContaNaLinha = Pick<
  CustoVisivel,
  | 'descricao'
  | 'tipoValor'
  | 'percentualBps'
  | 'valorPagoCentavos'
  | 'categoriaNome'
  | 'categoriaCor'
  | 'pessoaNome'
  | 'dataVencimento'
  | 'formaPagamento'
  | 'pagamentos'
>

export function LinhaEmAberto({
  custo,
  valor,
  hoje,
  podeEditar,
  selecionada,
  aoSelecionar,
  aberta,
  aoAbrir,
  aoConfirmar,
  aoRemoverPagamento,
  aoDispensar,
  evento,
}: {
  custo: ContaNaLinha
  valor: number
  hoje: string
  podeEditar: boolean
  selecionada: boolean
  aoSelecionar: () => void
  aberta: boolean
  aoAbrir: () => void
  aoConfirmar: (pagamento: Pagamento) => void
  /** Tira um lançamento do livro desta conta. */
  aoRemoverPagamento?: (pagamentoId: string) => void
  /** Só no mês de custo fixo: "não houve este mês", sem sair dinheiro. */
  aoDispensar?: () => void
  /**
   * De que evento e esta conta. Vazio na aba do evento, onde a resposta e o
   * titulo da pagina; preenchido na fila da organizacao, que e a tela inteira
   * que existe por causa desta pergunta.
   */
  evento?: ReactNode
}) {
  const vencida = custo.dataVencimento !== null && custo.dataVencimento < hoje
  const parcial = (custo.valorPagoCentavos ?? 0) > 0

  return (
    <li className={cn('border-b border-linha-sutil last:border-0', aberta && 'bg-white/[0.02]')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
        <input
          type="checkbox"
          checked={selecionada}
          disabled={!podeEditar}
          onChange={aoSelecionar}
          aria-label={`Selecionar ${custo.descricao}`}
          className="size-[18px] shrink-0 accent-[var(--acento)]"
        />
        {/*
          Base de 14rem: numa tela estreita é o RESTO da linha que desce, e não a
          descrição que encolhe. Com flex-1 puro ela ia a quase zero e o celular
          mostrava "som / de / open / air", uma palavra por linha.
        */}
        <div className="min-w-0 flex-1 basis-56">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold text-tinta-forte">{custo.descricao}</span>
            {custo.tipoValor === 'percentual' ? (
              <Etiqueta tom="neutro">{formatarPercentual(custo.percentualBps)} da receita</Etiqueta>
            ) : null}
            {parcial ? (
              <Etiqueta tom="atencao" title="O restante segue em aberto nesta mesma conta">
                Pago em parte
              </Etiqueta>
            ) : null}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-tinta3">
            <PontoDeCategoria nome={custo.categoriaNome} cor={custo.categoriaCor} />
            {custo.categoriaNome}
            {custo.pessoaNome ? ` · ${custo.pessoaNome}` : null}
            {evento}
          </span>
        </div>

        {/* Data, valor e botão descem JUNTOS, alinhados à direita. */}
        <span className="ml-auto flex shrink-0 items-center gap-4">
        <span className="w-28 shrink-0 text-right sm:text-left">
          <span
            className={cn('num block text-xs font-medium', vencida ? 'text-critico' : 'text-tinta')}
          >
            {custo.dataVencimento ? formatarDataCurta(custo.dataVencimento) : 'sem data'}
          </span>
          {custo.dataVencimento ? (
            <span className={cn('block text-2xs', vencida ? 'text-critico' : 'text-tinta3')}>
              {distanciaEmDias(custo.dataVencimento, hoje)}
            </span>
          ) : null}
        </span>

        <Valor
          centavos={valor}
          className="w-28 shrink-0 text-right text-md font-semibold text-tinta-forte"
        />

        {podeEditar ? (
          aberta ? (
            <Botao variante="fantasma" tamanho="sm" onClick={aoAbrir} className="w-20 shrink-0">
              Fechar
            </Botao>
          ) : (
            <Botao variante="secundario" tamanho="sm" onClick={aoAbrir} className="w-20 shrink-0">
              Pagar
            </Botao>
          )
        ) : null}
        </span>
      </div>

      {aberta ? (
        <RegistrarPagamento
          devido={valor}
          hoje={hoje}
          formaAnterior={custo.formaPagamento}
          pagamentos={custo.pagamentos}
          aoRemoverPagamento={aoRemoverPagamento}
          aoDispensar={aoDispensar}
          aoCancelar={aoAbrir}
          aoConfirmar={aoConfirmar}
        />
      ) : null}
    </li>
  )
}

/** "R$ 600,00 no Pix em 12/11": uma linha do livro, em português. */
function textoDoPagamento(pagamento: PagamentoVisivel): string {
  const forma = pagamento.forma ? ` · ${ROTULO_FORMA_PAGAMENTO[pagamento.forma]}` : ''
  return `${formatarBRL(pagamento.valorCentavos)}${forma} · ${formatarDataCurta(pagamento.dia)}`
}

/**
 * O painel "Registrar pagamento" (design system, Contas a pagar).
 *
 * Valor já vem com o devido; baixar o valor faz um pagamento PARCIAL — a conta
 * continua em aberto com o restante.
 *
 * NÃO há campo de comprovante, e isso é decisão. Ele existiu aqui: aceitava o
 * arquivo, validava, gravava o NOME e descartava o arquivo, porque upload está
 * fora do escopo. Campo que recebe dado e não cumpre o que promete ensina o
 * usuário a confiar no que não existe — e um comprovante que não se pode abrir
 * depois é pior que nenhum. A coluna segue no banco e o validador segue em
 * `modules/custos/comprovante.ts`: quando houver upload, a tela volta.
 */
function RegistrarPagamento({
  devido,
  hoje,
  formaAnterior,
  pagamentos,
  aoRemoverPagamento,
  aoDispensar,
  aoCancelar,
  aoConfirmar,
}: {
  devido: number
  hoje: string
  formaAnterior: FormaPagamento | null
  pagamentos: PagamentoVisivel[]
  aoRemoverPagamento?: ((pagamentoId: string) => void) | undefined
  aoDispensar?: (() => void) | undefined
  aoCancelar: () => void
  aoConfirmar: (pagamento: Pagamento) => void
}) {
  /*
   * Sem valor conhecido o campo começa VAZIO, e não com "0,00". É o caso do
   * custo percentual na fila da organização: o valor dele depende da receita da
   * festa, que aquela tela não tem à mão. Pré-preencher zero era oferecer um
   * valor que este mesmo painel recusa — o "Confirmar" já vinha com a resposta
   * de que não ia funcionar.
   */
  const valorConhecido = devido > 0
  const [valor, setValor] = useState(valorConhecido ? textoDeCentavos(devido) : '')
  const [data, setData] = useState(hoje)
  const [forma, setForma] = useState<FormaPagamento>(formaAnterior ?? 'pix')
  const [erro, setErro] = useState<string | undefined>()

  const centavos = centavosDeTexto(valor)
  const parcial = valorConhecido && centavos !== null && centavos > 0 && centavos < devido

  function confirmar() {
    if (centavos === null || centavos <= 0) {
      setErro('o valor pago precisa ser maior que zero')
      return
    }
    aoConfirmar({
      valorCentavos: centavos,
      dataPagamento: data,
      formaPagamento: forma,
      comprovanteNome: null,
      quitar: centavos >= devido,
    })
  }

  return (
    <div className="mx-5 mb-4 rounded-[var(--raio-medio)] border border-linha bg-afundado px-5 py-4">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-tinta-forte">Registrar pagamento</span>
        <span className="text-xs text-tinta3">sai do caixa com a data que você escolher</span>
      </div>

      {pagamentos.length > 0 ? (
        <div className="mb-4 border-b border-linha-sutil pb-3">
          <span className="rotulo !text-2xs">Já pago</span>
          <ul className="mt-1.5 flex flex-col gap-1">
            {pagamentos.map((pagamento) => (
              <li key={pagamento.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="num text-tinta2">{textoDoPagamento(pagamento)}</span>
                {aoRemoverPagamento && !pagamento.id.startsWith('otimista') ? (
                  <button
                    type="button"
                    onClick={() => aoRemoverPagamento(pagamento.id)}
                    aria-label={`Remover pagamento de ${formatarBRL(pagamento.valorCentavos)}`}
                    className="alvo-de-toque font-medium text-tinta3 underline decoration-dotted underline-offset-2 hover:text-critico"
                  >
                    Remover
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 @3xl:grid-cols-3">
        <Campo rotulo="Valor pago" erro={erro}>
          {(props) => (
            <EntradaValor
              {...props}
              prefixo="R$"
              autoFocus
              value={valor}
              onChange={(evento) => {
                setValor(evento.target.value)
                setErro(undefined)
              }}
            />
          )}
        </Campo>
        <Campo rotulo="Data">
          {(props) => (
            <span className="relative flex">
              <IconeCalendario className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-tinta3" />
              <input
                {...props}
                type="date"
                value={data}
                max={hoje}
                onChange={(evento) => setData(evento.target.value || hoje)}
                className="num h-11.5 w-full rounded-[var(--raio)] border border-linha-forte bg-afundado pl-10 pr-3 text-sm text-tinta outline-none focus:border-[rgba(188,242,63,0.5)] focus:shadow-[0_0_0_3px_rgba(188,242,63,0.14)]"
              />
            </span>
          )}
        </Campo>
        <Campo rotulo="Forma">
          {(props) => (
            <Selecao
              {...props}
              valor={forma}
              aoMudar={(escolhida) => setForma(escolhida as FormaPagamento)}
              opcoes={FORMAS_PAGAMENTO.map((opcao) => ({
                valor: opcao,
                rotulo: ROTULO_FORMA_PAGAMENTO[opcao],
              }))}
            />
          )}
        </Campo>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-xs leading-relaxed text-tinta3">
          {!valorConhecido ? (
            'Este valor depende da receita da festa. Digite quanto foi pago.'
          ) : parcial ? (
            <span className="text-atencao">
              Pagamento parcial: {formatarBRL(devido - (centavos ?? 0))} seguem em aberto nesta
              mesma conta.
            </span>
          ) : (
            'Pagou só uma parte? Ajuste o valor — o restante continua em aberto nesta mesma conta.'
          )}
        </p>
        <span className="flex flex-wrap items-center gap-2">
          {aoDispensar ? (
            <Botao variante="fantasma" onClick={aoDispensar} title="Tira este mês da fila sem registrar saída de dinheiro">
              Não houve este mês
            </Botao>
          ) : null}
          <Botao variante="fantasma" onClick={aoCancelar}>
            Cancelar
          </Botao>
          <Botao variante="primario" onClick={confirmar}>
            <IconeConfere className="size-4" />
            {parcial ? 'Registrar parcial' : 'Confirmar pagamento'}
          </Botao>
        </span>
      </div>
    </div>
  )
}

export function LinhaPaga({
  custo,
  podeEditar,
  aoMudarData,
  aoDesfazer,
  evento,
}: {
  custo: CustoVisivel
  podeEditar: boolean
  aoMudarData: (data: string | null) => void
  aoDesfazer: () => void
  evento?: ReactNode
}) {
  return (
    <li className="group flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha-sutil px-5 py-3.5 last:border-0">
      <span
        aria-hidden
        className="grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-acento text-sobre-acento"
      >
        <IconeConfere className="size-3" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-tinta">{custo.descricao}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-tinta3">
          <PontoDeCategoria nome={custo.categoriaNome} cor={custo.categoriaCor} />
          {custo.categoriaNome}
          {custo.pagamentos.length <= 1 && custo.formaPagamento
            ? ` · ${ROTULO_FORMA_PAGAMENTO[custo.formaPagamento]}`
            : null}
          {evento}
        </span>
        {/* Mais de um lançamento: quanto, como e quando, sem precisar abrir nada. */}
        {custo.pagamentos.length > 1 ? (
          <span className="num mt-0.5 block text-2xs text-tinta3">
            {custo.pagamentos.map(textoDoPagamento).join('  +  ')}
          </span>
        ) : null}
      </div>

      <label className="flex items-center gap-2">
        <span className="text-xs text-tinta3">pago em</span>
        <span className="sr-only">Data de pagamento de {custo.descricao}</span>
        <input
          type="date"
          value={custo.dataPagamento ?? ''}
          disabled={!podeEditar}
          onChange={(evento) => aoMudarData(evento.target.value || null)}
          className="num rounded-[8px] border border-transparent bg-transparent px-1.5 py-1 text-xs text-tinta2 outline-none hover:border-linha focus:border-[rgba(188,242,63,0.5)]"
        />
      </label>

      <Valor
        centavos={
          custo.valorPagoCentavos ?? custo.valorRealizadoCentavos ?? custo.valorOrcadoCentavos
        }
        className="w-32 shrink-0 text-right text-md font-semibold text-apurado"
      />

      {podeEditar ? (
        <Botao
          variante="fantasma"
          tamanho="sm"
          onClick={aoDesfazer}
          className="w-20 shrink-0 opacity-0 group-hover:opacity-100 focus:opacity-100"
        >
          Desfazer
        </Botao>
      ) : (
        <span className="w-20" />
      )}
    </li>
  )
}

/**
 * O valor em aberto de uma linha de custo.
 *
 * Custo fixo: o realizado quando já existe, senão o orçado — menos o que já foi
 * pago em parcial. Custo percentual: calculado sobre a receita, com a realizada
 * tendo prioridade sobre a prevista assim que há apuração.
 *
 * Função pura de módulo, fora do componente: é o que permite o useMemo declarar
 * suas dependências sem mentir.
 */
export function calcularValorEmAberto(
  custo: CustoVisivel,
  receitaBrutaRealizada: number,
  receitaBrutaOrcada: number,
): number {
  if (custo.tipoValor === 'percentual') {
    const devido = devidoDoPercentual(custo.percentualBps, receitaBrutaRealizada, receitaBrutaOrcada)
    return Math.max(0, devido - (custo.valorPagoCentavos ?? 0))
  }
  // Pagamento parcial desconta: "o restante continua em aberto nesta mesma conta".
  return Math.max(
    0,
    (custo.valorRealizadoCentavos ?? custo.valorOrcadoCentavos) - (custo.valorPagoCentavos ?? 0),
  )
}
