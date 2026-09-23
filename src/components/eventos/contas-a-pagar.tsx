'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, EntradaValor } from '@/components/ui/campo'
import { IconeCalendario, IconeClipe, IconeConfere, IconeRecibo } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { FiltroSimples, Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { agruparPorCategoria } from '@/components/grades/agrupar'
import { useCustosDoEvento } from '@/components/grades/usar-custos'
import { distanciaEmDias, formatarDataCurta, hojeISO } from '@/lib/dates'
import {
  aplicarBps,
  centavosDeTexto,
  formatarBRL,
  formatarPercentual,
  somarLista,
  textoDeCentavos,
} from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import {
  ACEITE_DE_COMPROVANTE,
  validarComprovante,
} from '@/modules/custos/comprovante'
import {
  FORMAS_PAGAMENTO,
  ROTULO_FORMA_PAGAMENTO,
  type FormaPagamento,
} from '@/modules/custos/schema'
import type { CustoVisivel } from '@/modules/custos/types'

type Visao = 'abertas' | 'pagas' | 'todas'

/**
 * Contas a pagar do evento (design system, "Evento · Contas a pagar").
 *
 * É uma FILA DE PAGAMENTO: a ordem é o vencimento, agrupado por data ("Vencem
 * ter, 20 out"), e não por categoria — agrupar por categoria enterraria a
 * urgência. A categoria entra como filtro.
 *
 * Pagar abre o painel "Registrar pagamento" na própria linha: valor (total ou
 * parcial), data, forma e comprovante. Parcial deixa a conta em aberto com o
 * restante, sem criar outra linha.
 *
 * Não busca nada: reusa `useCustosDoEvento`, a mesma chave de cache da grade, e
 * pagar aqui move a linha na grade no mesmo quadro (seção 7).
 */
export function ContasAPagar({
  eventoId,
  inicial,
  receitaBrutaRealizada,
  receitaBrutaOrcada,
  timezone,
  podeEditar,
}: {
  eventoId: string
  inicial: CustoVisivel[]
  receitaBrutaRealizada: number
  receitaBrutaOrcada: number
  timezone: string
  podeEditar: boolean
}) {
  const { custos, editar, registrarPagamento } = useCustosDoEvento(eventoId, inicial)
  const hoje = hojeISO(timezone)
  const [visao, setVisao] = useState<Visao>('abertas')
  const [soDaCategoria, setSoDaCategoria] = useState<string>('todas')
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set())
  const [pagando, setPagando] = useState<string | null>(null)

  const valorEmAberto = useCallback(
    (custo: CustoVisivel) => calcularValorEmAberto(custo, receitaBrutaRealizada, receitaBrutaOrcada),
    [receitaBrutaRealizada, receitaBrutaOrcada],
  )

  const pendentes = useMemo(
    () =>
      custos
        .filter((custo) => custo.statusPagamento === 'pendente')
        .sort((a, b) => {
          // Sem vencimento vai para o fim: o que tem prazo é mais urgente.
          if (a.dataVencimento === b.dataVencimento) return a.ordem - b.ordem
          if (!a.dataVencimento) return 1
          if (!b.dataVencimento) return -1
          return a.dataVencimento < b.dataVencimento ? -1 : 1
        }),
    [custos],
  )
  const pagos = useMemo(
    () =>
      custos
        .filter((custo) => custo.statusPagamento === 'pago')
        .sort((a, b) => (b.dataPagamento ?? '').localeCompare(a.dataPagamento ?? '')),
    [custos],
  )

  const totalEmAberto = somarLista(pendentes.map(valorEmAberto))
  const categorias = useMemo(() => agruparPorCategoria(custos), [custos])

  const daVisao = (visao === 'abertas' ? pendentes : visao === 'pagas' ? pagos : [...pendentes, ...pagos]).filter(
    (custo) => soDaCategoria === 'todas' || custo.categoriaId === soDaCategoria,
  )

  /** Grupos por data de vencimento, na ordem da fila. */
  const porVencimento = useMemo(() => {
    const grupos: Array<{ data: string | null; itens: CustoVisivel[] }> = []
    for (const custo of daVisao) {
      const chave = custo.statusPagamento === 'pago' ? `pago` : (custo.dataVencimento ?? 'sem-data')
      const ultimo = grupos.at(-1)
      const chaveDoUltimo = ultimo
        ? ultimo.itens[0]?.statusPagamento === 'pago'
          ? 'pago'
          : (ultimo.data ?? 'sem-data')
        : null
      if (ultimo && chaveDoUltimo === chave) ultimo.itens.push(custo)
      else grupos.push({ data: custo.statusPagamento === 'pago' ? null : custo.dataVencimento, itens: [custo] })
    }
    return grupos
  }, [daVisao])

  const selecionadasValidas = pendentes.filter((custo) => selecionadas.has(custo.id))
  const totalSelecionado = somarLista(selecionadasValidas.map(valorEmAberto))

  function alternarSelecao(id: string) {
    setSelecionadas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(id)) proximas.delete(id)
      else proximas.add(id)
      return proximas
    })
  }

  function pagarSelecionadas() {
    for (const custo of selecionadasValidas) {
      editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pago' } })
    }
    setSelecionadas(new Set())
  }

  if (custos.length === 0) {
    return (
      <section className="solido mt-5 rounded-[var(--raio-grande)]">
        <Vazio
          icone={<IconeRecibo />}
          titulo="Nenhum custo lançado"
          descricao="As contas a pagar saem das linhas de custo. Comece pela aba de custos."
        />
      </section>
    )
  }

  return (
    <section className="solido mt-5 overflow-hidden rounded-[var(--raio-grande)]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-linha px-4 py-3.5">
        <div className="vidro-fino rounded-[14px] p-1">
          <ControleSegmentado
            rotulo="Quais contas"
            tamanho="sm"
            valor={visao}
            aoMudar={setVisao}
            opcoes={[
              { valor: 'abertas', rotulo: `Em aberto · ${pendentes.length}` },
              { valor: 'pagas', rotulo: `Pagas · ${pagos.length}` },
              { valor: 'todas', rotulo: 'Todas' },
            ]}
          />
        </div>
        {categorias.length > 1 ? (
          <FiltroSimples
            rotulo="Categoria"
            valor={soDaCategoria}
            aoMudar={setSoDaCategoria}
            className="w-52"
            opcoes={[
              { valor: 'todas', rotulo: 'Todas as categorias' },
              ...categorias.map((grupo) => ({ valor: grupo.categoriaId, rotulo: grupo.nome })),
            ]}
          />
        ) : null}

        <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
          <dl className="flex items-end gap-5">
            <div className="flex flex-col items-end gap-0.5">
              <dt className="text-2xs text-tinta3">Em aberto</dt>
              <dd>
                <Valor
                  centavos={totalEmAberto}
                  className={cn('text-sm font-semibold', totalEmAberto > 0 ? 'text-atencao' : 'text-tinta2')}
                />
              </dd>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <dt className="text-2xs text-tinta3">Selecionadas</dt>
              <dd className="text-sm font-semibold text-tinta-forte">
                {selecionadasValidas.length} · <Valor centavos={totalSelecionado} />
              </dd>
            </div>
          </dl>
          <span aria-hidden className="hidden h-8 w-px bg-linha lg:block" />
          <Botao
            variante="secundario"
            tamanho="sm"
            disabled={!podeEditar || selecionadasValidas.length === 0}
            onClick={pagarSelecionadas}
          >
            Pagar selecionadas
          </Botao>
        </div>
      </div>

      {daVisao.length === 0 ? (
        <Vazio
          icone={<IconeConfere />}
          titulo={visao === 'pagas' ? 'Nenhuma conta paga ainda' : 'Nada em aberto'}
          descricao={
            visao === 'pagas'
              ? 'O que for pago aparece aqui, com a data e a forma de pagamento.'
              : 'Todos os custos deste evento estão pagos.'
          }
        />
      ) : (
        porVencimento.map((grupo, indice) => {
          const pago = grupo.itens[0]?.statusPagamento === 'pago'
          const vencido = grupo.data !== null && grupo.data < hoje
          return (
            <div key={`${grupo.data ?? 'x'}-${indice}`}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha-sutil bg-white/[0.02] px-5 py-3">
                <span className="flex items-center gap-2.5">
                  <span className="text-sm font-semibold text-tinta-forte">
                    {pago
                      ? 'Pagas'
                      : grupo.data
                        ? `${vencido ? 'Venceram' : 'Vencem'} ${formatarDataCurta(grupo.data)}`
                        : 'Sem vencimento'}
                  </span>
                  {!pago && grupo.data ? (
                    <Etiqueta tom={vencido ? 'negativo' : 'atencao'} comPonto>
                      {distanciaEmDias(grupo.data, hoje)}
                    </Etiqueta>
                  ) : null}
                </span>
                <span className="text-xs text-tinta3">
                  {plural(grupo.itens.length, 'conta', 'contas')} ·{' '}
                  <Valor
                    centavos={somarLista(grupo.itens.map((custo) => (pago ? (custo.valorPagoCentavos ?? 0) : valorEmAberto(custo))))}
                    className="font-semibold text-tinta-forte"
                  />
                </span>
              </div>
              <ul>
                {grupo.itens.map((custo) =>
                  custo.statusPagamento === 'pago' ? (
                    <LinhaPaga
                      key={custo.id}
                      custo={custo}
                      podeEditar={podeEditar}
                      aoMudarData={(data) =>
                        editar.mutate({ id: custo.id, mudanca: { dataPagamento: data } })
                      }
                      aoDesfazer={() =>
                        editar.mutate({ id: custo.id, mudanca: { statusPagamento: 'pendente' } })
                      }
                    />
                  ) : (
                    <LinhaEmAberto
                      key={custo.id}
                      custo={custo}
                      valor={valorEmAberto(custo)}
                      hoje={hoje}
                      podeEditar={podeEditar}
                      selecionada={selecionadas.has(custo.id)}
                      aoSelecionar={() => alternarSelecao(custo.id)}
                      aberta={pagando === custo.id}
                      aoAbrir={() => setPagando(pagando === custo.id ? null : custo.id)}
                      aoConfirmar={(pagamento) => {
                        registrarPagamento.mutate({ id: custo.id, pagamento })
                        setPagando(null)
                      }}
                    />
                  ),
                )}
              </ul>
            </div>
          )
        })
      )}
    </section>
  )
}

interface Pagamento {
  valorCentavos: number
  dataPagamento: string
  formaPagamento: FormaPagamento | null
  comprovanteNome: string | null
  quitar: boolean
}

function LinhaEmAberto({
  custo,
  valor,
  hoje,
  podeEditar,
  selecionada,
  aoSelecionar,
  aberta,
  aoAbrir,
  aoConfirmar,
}: {
  custo: CustoVisivel
  valor: number
  hoje: string
  podeEditar: boolean
  selecionada: boolean
  aoSelecionar: () => void
  aberta: boolean
  aoAbrir: () => void
  aoConfirmar: (pagamento: Pagamento) => void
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
        <div className="min-w-0 flex-1">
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
          <span className="mt-0.5 flex items-center gap-2 text-xs text-tinta3">
            <PontoDeCategoria nome={custo.categoriaNome} cor={custo.categoriaCor} />
            {custo.categoriaNome}
            {custo.pessoaNome ? ` · ${custo.pessoaNome}` : null}
          </span>
        </div>

        <span className="w-28 shrink-0 text-right sm:text-left">
          <span className={cn('num block text-xs font-medium', vencida ? 'text-critico' : 'text-tinta')}>
            {custo.dataVencimento ? formatarDataCurta(custo.dataVencimento) : 'sem data'}
          </span>
          {custo.dataVencimento ? (
            <span className={cn('block text-2xs', vencida ? 'text-critico' : 'text-tinta3')}>
              {distanciaEmDias(custo.dataVencimento, hoje)}
            </span>
          ) : null}
        </span>

        <Valor centavos={valor} className="w-32 shrink-0 text-right text-md font-semibold text-tinta-forte" />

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
      </div>

      {aberta ? (
        <RegistrarPagamento
          devido={valor}
          hoje={hoje}
          formaAnterior={custo.formaPagamento}
          aoCancelar={aoAbrir}
          aoConfirmar={aoConfirmar}
        />
      ) : null}
    </li>
  )
}

/**
 * O painel "Registrar pagamento" (design system, Contas a pagar).
 *
 * Valor já vem com o devido; baixar o valor faz um pagamento PARCIAL — a conta
 * continua em aberto com o restante. O comprovante é pré-estrutura: o arquivo é
 * validado e o NOME fica registrado, mas o envio ainda não existe (upload está
 * fora do MVP; ver `modules/custos/comprovante.ts`).
 */
function RegistrarPagamento({
  devido,
  hoje,
  formaAnterior,
  aoCancelar,
  aoConfirmar,
}: {
  devido: number
  hoje: string
  formaAnterior: FormaPagamento | null
  aoCancelar: () => void
  aoConfirmar: (pagamento: Pagamento) => void
}) {
  const avisos = useAvisos()
  const [valor, setValor] = useState(textoDeCentavos(devido))
  const [data, setData] = useState(hoje)
  const [forma, setForma] = useState<FormaPagamento>(formaAnterior ?? 'pix')
  const [comprovante, setComprovante] = useState<string | null>(null)
  const [erro, setErro] = useState<string | undefined>()
  const arquivo = useRef<HTMLInputElement | null>(null)

  const centavos = centavosDeTexto(valor)
  const parcial = centavos !== null && centavos > 0 && centavos < devido

  function confirmar() {
    if (centavos === null || centavos <= 0) {
      setErro('o valor pago precisa ser maior que zero')
      return
    }
    aoConfirmar({
      valorCentavos: centavos,
      dataPagamento: data,
      formaPagamento: forma,
      comprovanteNome: comprovante,
      quitar: centavos >= devido,
    })
  }

  return (
    <div className="mx-5 mb-4 rounded-[var(--raio-medio)] border border-linha bg-afundado px-5 py-4">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-tinta-forte">Registrar pagamento</span>
        <span className="text-xs text-tinta3">sai do caixa com a data que você escolher</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
        <Campo rotulo="Comprovante">
          {(props) => (
            <>
              <input
                ref={arquivo}
                type="file"
                accept={ACEITE_DE_COMPROVANTE}
                className="sr-only"
                tabIndex={-1}
                onChange={(evento) => {
                  const escolhido = evento.target.files?.[0]
                  if (!escolhido) return
                  const problema = validarComprovante(escolhido)
                  if (problema) {
                    avisos.falhou('Comprovante não aceito', problema)
                    return
                  }
                  setComprovante(escolhido.name)
                }}
              />
              <button
                id={props.id}
                type="button"
                onClick={() => arquivo.current?.click()}
                title="O arquivo fica registrado pelo nome; o envio chega numa próxima versão."
                className={cn(
                  'flex h-11.5 w-full items-center justify-center gap-2 rounded-[var(--raio)] border border-dashed px-3 text-sm',
                  'transition-colors hover:border-acento-borda hover:text-tinta',
                  comprovante ? 'border-acento-borda text-tinta' : 'border-linha-forte text-tinta2',
                )}
              >
                <IconeClipe className="size-4 shrink-0" />
                <span className="truncate">{comprovante ?? 'Anexar PDF ou foto'}</span>
              </button>
            </>
          )}
        </Campo>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-xs leading-relaxed text-tinta3">
          {parcial ? (
            <span className="text-atencao">
              Pagamento parcial: {formatarBRL(devido - (centavos ?? 0))} seguem em aberto nesta mesma
              conta.
            </span>
          ) : (
            'Pagou só uma parte? Ajuste o valor — o restante continua em aberto nesta mesma conta.'
          )}
        </p>
        <span className="flex items-center gap-2">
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

function LinhaPaga({
  custo,
  podeEditar,
  aoMudarData,
  aoDesfazer,
}: {
  custo: CustoVisivel
  podeEditar: boolean
  aoMudarData: (data: string | null) => void
  aoDesfazer: () => void
}) {
  return (
    <li className="group flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha-sutil px-5 py-3.5 last:border-0">
      <span aria-hidden className="grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-acento text-sobre-acento">
        <IconeConfere className="size-3" />
      </span>
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-tinta">{custo.descricao}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-tinta3">
          <PontoDeCategoria nome={custo.categoriaNome} cor={custo.categoriaCor} />
          {custo.categoriaNome}
          {custo.formaPagamento ? ` · ${ROTULO_FORMA_PAGAMENTO[custo.formaPagamento]}` : null}
          {custo.comprovanteNome ? (
            <span className="inline-flex items-center gap-1 text-tinta2" title="Comprovante registrado">
              · <IconeClipe className="size-3" /> {custo.comprovanteNome}
            </span>
          ) : null}
        </span>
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
        centavos={custo.valorPagoCentavos ?? custo.valorRealizadoCentavos ?? custo.valorOrcadoCentavos}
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
function calcularValorEmAberto(
  custo: CustoVisivel,
  receitaBrutaRealizada: number,
  receitaBrutaOrcada: number,
): number {
  if (custo.tipoValor === 'percentual') {
    const base = receitaBrutaRealizada > 0 ? receitaBrutaRealizada : receitaBrutaOrcada
    return Math.max(0, aplicarBps(base, custo.percentualBps) - (custo.valorPagoCentavos ?? 0))
  }
  // Pagamento parcial desconta: "o restante continua em aberto nesta mesma conta".
  return Math.max(
    0,
    (custo.valorRealizadoCentavos ?? custo.valorOrcadoCentavos) - (custo.valorPagoCentavos ?? 0),
  )
}
