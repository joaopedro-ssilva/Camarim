'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type ReactNode } from 'react'
import { CabecalhoDePagina, Rota, Voltar } from '@/components/layout/cabecalho'
import { Botao } from '@/components/ui/botao'
import { Barra, Etiqueta, Percentual, Selo, Valor, Vidro } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Abas, type DefinicaoAba } from '@/components/ui/abas'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import {
  IconeBaixar,
  IconeDocumento,
  IconeBloqueio,
  IconeCaixa,
  IconeCalendario,
  IconeDuplicar,
  IconeLapis,
  IconeLixeira,
  IconeLocal,
  IconePessoas,
} from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { useAvisos } from '@/components/ui/avisos'
import { GradeDeCustos } from '@/components/grades/grade-de-custos'
import { GradeDeReceitas } from '@/components/grades/grade-de-receitas'
import { CronogramaDoEvento } from '@/components/cronograma/cronograma-do-evento'
import { ContasAPagar } from './contas-a-pagar'
import { PontoDeEquilibrio } from './ponto-de-equilibrio'
import { VendasDoEvento } from './vendas-do-evento'
import { FormularioDeEvento } from './formulario-de-evento'
import { FolhaDaFesta } from '@/components/estoque/folha-da-festa'
import { comUnidade } from '@/modules/estoque/domain/estoque'
import type { LinhaDaFolha } from '@/modules/estoque/types'
import { atualizar, buscar, criar, mensagemDoErro } from '@/lib/http'
import { chaves } from '@/lib/query'
import { dataISODeInstante, diferencaEmDias, formatarDataCurta, formatarHora } from '@/lib/dates'
import { somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import type { EventoDetalhado } from '@/modules/eventos/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { AjustesDeTela } from '@/lib/ajustes'
import type { CustoVisivel } from '@/modules/custos/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import type { PessoaParaSelecao } from '@/modules/pessoas/types'
import type { CanalVisivel } from '@/modules/canais/types'
import type { CronogramaDoEvento as Cronograma } from '@/modules/cronograma/types'
import {
  calcularCenario,
  type LinhaDeCusto,
  type LinhaDeReceita,
} from '@/modules/relatorios/domain/calculos'

/**
 * Visão do evento (design system, telas "Evento · …").
 *
 * As abas são ESTADO LOCAL, não rota (seção 7). Trocar de aba não navega, não
 * mexe na URL e não busca nada: custos e receitas já vieram no carregamento
 * inicial da rota.
 *
 * O resumo de vidro recalcula no cliente a partir das mesmas listas que as
 * grades editam — editar uma célula de custo move o resultado no mesmo quadro,
 * sem ida ao servidor e sem revalidatePath.
 */
export function VisaoDoEvento({
  evento,
  custosIniciais,
  receitasIniciais,
  categoriasDeCusto,
  categoriasDeReceita,
  pessoas,
  timezone,
  podeEditar,
  podeGerir,
  referenciaDeTicket,
  cronograma,
  canais,
  ajustes,
  folhaInicial,
}: {
  /** A folha de estoque desta festa. Vazia com o ajuste desligado. */
  folhaInicial: LinhaDaFolha[]
  evento: EventoDetalhado
  custosIniciais: CustoVisivel[]
  receitasIniciais: ReceitaVisivel[]
  categoriasDeCusto: CategoriaVisivel[]
  categoriasDeReceita: CategoriaVisivel[]
  pessoas: PessoaParaSelecao[]
  timezone: string
  podeEditar: boolean
  /**
   * Duplicar e arquivar: atos da produtora, não do evento. Membro restrito que
   * o dono fez editor edita o evento e não faz nenhum dos dois.
   */
  podeGerir: boolean
  referenciaDeTicket: { centavos: number; eventoNome: string } | null
  cronograma: Cronograma
  canais: CanalVisivel[]
  /** Quais abas esta organização escolheu ver. Ver lib/ajustes.ts. */
  ajustes: AjustesDeTela
}) {
  const [abaAtiva, setAbaAtiva] = useState('custos')
  const [editando, setEditando] = useState(false)
  const [duplicando, setDuplicando] = useState(false)
  const [folhaAberta, setFolhaAberta] = useState(false)
  const router = useRouter()
  const avisos = useAvisos()
  const clienteDeQuery = useQueryClient()

  const { data: folha = folhaInicial } = useQuery({
    queryKey: chaves.folhaDoEvento(evento.id),
    queryFn: () => buscar<LinhaDaFolha[]>(`/api/eventos/${evento.id}/estoque`),
    initialData: folhaInicial,
    enabled: ajustes.mostrarEstoque,
  })
  const folhaFeita = folha.some((linha) => linha.levado > 0 || linha.sobrou > 0)
  const pedirSobras =
    ajustes.mostrarEstoque && podeEditar && evento.status === 'realizado' && folha.length > 0 && !folhaFeita
  const emEstoque =
    ajustes.mostrarEstoque && (evento.status === 'planejado' || evento.status === 'confirmado' || evento.status === 'rascunho')
      ? folha.filter((linha) => linha.grupo === 'bebida' && linha.saldo > 0)
      : []

  // As mesmas chaves que as grades usam: o TanStack Query desduplica, então
  // não há busca extra — só uma segunda inscrição no mesmo cache.
  const { data: custos = custosIniciais } = useQuery({
    queryKey: chaves.custosDoEvento(evento.id),
    queryFn: () => buscar<CustoVisivel[]>(`/api/custos?eventoId=${evento.id}`),
    initialData: custosIniciais,
  })

  const { data: receitas = receitasIniciais } = useQuery({
    queryKey: chaves.receitasDoEvento(evento.id),
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${evento.id}`),
    initialData: receitasIniciais,
  })

  const resultado = useMemo(() => {
    const linhasDeCusto: LinhaDeCusto[] = custos.map((custo) => ({
      tipoValor: custo.tipoValor,
      valorOrcadoCentavos: custo.valorOrcadoCentavos,
      percentualBps: custo.percentualBps,
      valorRealizadoCentavos: custo.valorRealizadoCentavos,
    }))
    const linhasDeReceita: LinhaDeReceita[] = receitas.map((receita) => ({
      ehBilheteria: receita.ehBilheteria,
      valorPrevistoCentavos: receita.valorPrevistoCentavos,
      valorRealizadoCentavos: receita.valorRealizadoCentavos,
    }))

    return {
      orcado: calcularCenario(linhasDeCusto, linhasDeReceita, 'orcado'),
      realizado: calcularCenario(linhasDeCusto, linhasDeReceita, 'realizado'),
      temRealizado:
        receitas.some((receita) => receita.valorRealizadoCentavos !== null) ||
        custos.some((custo) => custo.tipoValor === 'fixo' && custo.valorRealizadoCentavos !== null),
    }
  }, [custos, receitas])

  const pendentes = custos.filter((custo) => custo.statusPagamento === 'pendente').length
  const pago = somarLista(custos.map((custo) => custo.valorPagoCentavos ?? 0))
  const cancelado = evento.status === 'cancelado'

  const reativar = useMutation({
    mutationFn: () => atualizar(`/api/eventos/${evento.id}`, { status: 'planejado' }),
    onSuccess: () => router.refresh(),
    onError: (erro) => avisos.falhou('Não consegui reativar', mensagemDoErro(erro)),
  })

  const arquivar = useMutation({
    mutationFn: () => criar(`/api/eventos/${evento.id}/arquivar`, {}),
    onSuccess: () => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.eventos() })
      clienteDeQuery.invalidateQueries({ queryKey: chaves.eventosArquivados() })
      router.push('/eventos')
    },
    onError: (erro) => avisos.falhou('Não consegui arquivar', mensagemDoErro(erro)),
  })

  const restaurar = useMutation({
    mutationFn: () => criar(`/api/eventos/${evento.id}/arquivar?desfazer=1`, {}),
    onSuccess: () => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.eventos() })
      clienteDeQuery.invalidateQueries({ queryKey: chaves.eventosArquivados() })
      router.refresh()
    },
    onError: (erro) => avisos.falhou('Não consegui restaurar', mensagemDoErro(erro)),
  })

  // A virada de dia explícita: "+1 dia" quando a festa termina no dia seguinte.
  const diaInicio = dataISODeInstante(evento.dataInicio, timezone)
  const diaFim = dataISODeInstante(evento.dataFim, timezone)
  const diasAMais = diferencaEmDias(diaInicio, diaFim)

  const abaDeContas = () => setAbaAtiva('contas')

  return (
    <Rota>
      <CabecalhoDePagina
        voltar={<Voltar href="/eventos">Eventos</Voltar>}
        antesDoTitulo={<EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="grande" />}
        titulo={evento.nome}
        depoisDoTitulo={
          <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
            {ROTULO_STATUS[evento.status]}
          </Etiqueta>
        }
        apoio={
          <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-tinta2">
            <Meta icone={<IconeCalendario />}>
              <span className="num">
                {formatarDataCurta(diaInicio)} · {formatarHora(evento.dataInicio, timezone)}
                {diasAMais > 0 ? (
                  <>
                    {' → '}
                    {formatarDataCurta(diaFim)} · {formatarHora(evento.dataFim, timezone)}
                  </>
                ) : (
                  <> — {formatarHora(evento.dataFim, timezone)}</>
                )}
              </span>
              {diasAMais > 0 ? (
                <Selo tom="violeta">+{plural(diasAMais, 'dia', 'dias')}</Selo>
              ) : null}
            </Meta>
            {evento.localNome ? (
              <>
                <Separador />
                <Meta icone={<IconeLocal />}>{evento.localNome}</Meta>
              </>
            ) : null}
            {evento.capacidade ? (
              <>
                <Separador />
                <Meta icone={<IconePessoas />}>
                  capacidade {evento.capacidade.toLocaleString('pt-BR')}
                </Meta>
              </>
            ) : null}
            {evento.publicoPagante ? (
              <>
                <Separador />
                <span className="num">
                  {plural(evento.publicoPagante, 'pagante', 'pagantes')}
                  {evento.ticketMedioCentavos > 0 ? (
                    <>
                      {' · ticket '}
                      <Valor centavos={evento.ticketMedioCentavos} />
                    </>
                  ) : null}
                </span>
              </>
            ) : null}
          </span>
        }
        acoes={
          <>
            {/*
             * Duas saídas, e elas servem a públicos diferentes: o resumo é para
             * MOSTRAR a alguem — o sócio, no WhatsApp — e o CSV é para CONFERIR
             * com o extrato. Tratar as duas como "exportar" obrigava quem queria
             * a primeira a abrir uma planilha.
             */}
            <Botao variante="secundario" comoFilho>
              <Link href={`/eventos/${evento.id}/resumo`}>
                <IconeDocumento className="size-4" />
                Resumo
              </Link>
            </Botao>
            {/*
             * Link comum, não botão com fetch: o navegador baixa o arquivo
             * sozinho e a sessão vai no cookie.
             */}
            <Botao variante="secundario" comoFilho>
              <a href={`/api/eventos/${evento.id}/exportar`} download>
                <IconeBaixar className="size-4" />
                CSV
              </a>
            </Botao>
            {podeEditar ? (
              <Botao
                variante="secundario"
                onClick={() => setEditando(true)}
                className="!border-violeta-borda ![background:linear-gradient(180deg,rgba(169,139,255,0.16)_0%,rgba(169,139,255,0.06)_100%)]"
              >
                <IconeLapis className="size-4" />
                Editar
              </Botao>
            ) : null}
            <Menu
              titulo={evento.nome}
              gatilho={
                <Botao variante="fantasma" tamanho="icone" aria-label={`Mais ações de ${evento.nome}`}>
                  <IconeReticencias />
                </Botao>
              }
              itens={[
                ...(ajustes.mostrarEstoque
                  ? [
                      {
                        rotulo: 'Estoque da festa',
                        icone: <IconeCaixa />,
                        aoEscolher: () => setFolhaAberta(true),
                      },
                    ]
                  : []),
                {
                  rotulo: 'Duplicar edição',
                  icone: <IconeDuplicar />,
                  aoEscolher: () => setDuplicando(true),
                  desabilitado: !podeGerir,
                },
                {
                  rotulo: 'Exportar contas',
                  icone: <IconeBaixar />,
                  aoEscolher: () => {
                    window.location.href = `/api/eventos/${evento.id}/exportar`
                  },
                },
                ...(evento.arquivado
                  ? []
                  : [
                      {
                        rotulo: 'Arquivar evento',
                        icone: <IconeLixeira />,
                        aoEscolher: () => arquivar.mutate(),
                        perigo: true,
                        desabilitado: !podeGerir,
                      },
                    ]),
              ]}
            />
          </>
        }
      />

      {evento.arquivado ? (
        <FaixaDeAviso
          tom="atencao"
          icone={<IconeBloqueio />}
          titulo="Evento arquivado."
          acao={
            podeGerir ? (
              <Botao
                variante="secundario"
                tamanho="sm"
                carregando={restaurar.isPending}
                onClick={() => restaurar.mutate()}
              >
                Restaurar
              </Botao>
            ) : null
          }
        >
          Fica fora das listas e das somas. Para excluir de vez, vá à área de arquivados em Eventos.
        </FaixaDeAviso>
      ) : null}

      {cancelado ? (
        <FaixaDeAviso
          tom="critico"
          icone={<IconeBloqueio />}
          titulo="Evento cancelado."
          acao={
            podeEditar ? (
              <>
                <Botao
                  variante="fantasma"
                  tamanho="sm"
                  carregando={reativar.isPending}
                  onClick={() => reativar.mutate()}
                >
                  Reativar
                </Botao>
                <Botao variante="secundario" tamanho="sm" onClick={abaDeContas}>
                  Revisar contas
                </Botao>
              </>
            ) : (
              <Botao variante="secundario" tamanho="sm" onClick={abaDeContas}>
                Revisar contas
              </Botao>
            )
          }
        >
          Fica fora das somas do Início e do Comparativo
          {pendentes > 0
            ? `, mas ${plural(pendentes, 'conta segue', 'contas seguem')} em aberto — pague o que ainda for devido e cancele o resto.`
            : '.'}
        </FaixaDeAviso>
      ) : null}

      {pedirSobras ? (
        <FaixaDeAviso
          tom="acento"
          icone={<IconeCaixa />}
          titulo="Sobrou bebida?"
          acao={
            <Botao variante="secundario" tamanho="sm" onClick={() => setFolhaAberta(true)}>
              Anotar sobras
            </Botao>
          }
        >
          Anote o que voltou para o estoque e a próxima compra sai menor.
        </FaixaDeAviso>
      ) : null}

      <ResumoDoEvento
        resultado={resultado}
        pagoCentavos={pago}
        pendentes={pendentes}
      />

      {/*
       * Sem moldura em volta das abas, de propósito: um `overflow-hidden` aqui
       * criaria contexto de rolagem e mataria o `position: sticky` do cabeçalho
       * da grade, que segura os nomes das colunas numa lista longa.
       */}
      {/*
        As abas são MONTADAS e não literais porque quatro delas dependem de
        ajuste da organização. O `satisfies` dá o tipo às entradas e o `flatMap`
        tira as desligadas — escrever `{cond ? aba : null}` dentro do literal
        faria o `Abas` receber buraco e a contagem sair errada.

        Custos e Receitas não têm ajuste, e isso é proposital: são o produto.
        Organização que não quer lançar custo nem receita não quer este sistema.
      */}
      <Abas
        ativa={abaAtiva}
        aoMudar={setAbaAtiva}
        abas={(
          [
          {
            valor: 'custos',
            rotulo: 'Custos',
            contagem: custos.length,
            tomContagem: abaAtiva === 'custos' ? 'acento' : 'neutro',
            conteudo: (
              <>
                {emEstoque.length > 0 ? (
                  <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-tinta3">
                    <IconeCaixa className="size-4 shrink-0" />
                    <span>
                      Antes de comprar bebida, em estoque:{' '}
                      <span className="text-tinta2">
                        {emEstoque
                          .slice(0, 3)
                          .map((linha) => `${comUnidade(linha.saldo, linha.unidade)} de ${linha.nome}`)
                          .join(', ')}
                        {emEstoque.length > 3 ? ` e mais ${emEstoque.length - 3}` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFolhaAberta(true)}
                      className="alvo-de-toque font-semibold text-acento hover:underline"
                    >
                      Ver folha
                    </button>
                  </p>
                ) : null}
                <GradeDeCustos
                  eventoId={evento.id}
                  inicial={custosIniciais}
                  categorias={categoriasDeCusto}
                  pessoas={pessoas}
                  receitaBrutaOrcada={resultado.orcado.receitaBruta}
                  receitaBrutaRealizada={resultado.realizado.receitaBruta}
                  podeEditar={podeEditar}
                  ajustes={ajustes}
                />
              </>
            ),
          },
          {
            valor: 'receitas',
            rotulo: 'Receitas',
            contagem: receitas.length,
            tomContagem: abaAtiva === 'receitas' ? 'acento' : 'neutro',
            conteudo: (
              <GradeDeReceitas
                eventoId={evento.id}
                inicial={receitasIniciais}
                categorias={categoriasDeReceita}
                podeEditar={podeEditar}
                timezone={timezone}
                comVendasExternas={ajustes.mostrarVendasExternas}
                aoIrParaVendas={
                  ajustes.mostrarVendasExternas ? () => setAbaAtiva('vendas') : undefined
                }
              />
            ),
          },
          ajustes.mostrarContasAPagar && {
            valor: 'contas',
            rotulo: 'Contas a pagar',
            contagem: pendentes,
            tomContagem: 'atencao',
            conteudo: (
              <ContasAPagar
                eventoId={evento.id}
                inicial={custosIniciais}
                receitaBrutaRealizada={resultado.realizado.receitaBruta}
                receitaBrutaOrcada={resultado.orcado.receitaBruta}
                timezone={timezone}
                podeEditar={podeEditar}
              />
            ),
          },
          ajustes.mostrarVendasExternas && {
            valor: 'vendas',
            rotulo: 'Vendas externas',
            conteudo: (
              <VendasDoEvento
                eventoId={evento.id}
                inicial={receitasIniciais}
                canais={canais.filter((canal) => canal.tipo === 'venda' && canal.ativo)}
                podeEditar={podeEditar}
                timezone={timezone}
                aoVerReceitas={() => setAbaAtiva('receitas')}
              />
            ),
          },
          ajustes.mostrarDivulgacao && {
            /*
             * "Divulgação" (e não "Cronograma", como antes): o design nomeia a
             * aba pelo que ela serve — a campanha que enche a festa —, não pela
             * forma de calendário.
             */
            valor: 'cronograma',
            rotulo: 'Divulgação',
            conteudo: (
              <CronogramaDoEvento
                eventoId={evento.id}
                dataDoEvento={evento.dataInicio}
                eventoCancelado={cancelado}
                inicial={cronograma}
                canais={canais.filter((canal) => canal.tipo === 'divulgacao')}
                timezone={timezone}
                podeEditar={podeEditar}
              />
            ),
          },
          ajustes.mostrarPontoDeEquilibrio && {
            valor: 'equilibrio',
            rotulo: 'Ponto de equilíbrio',
            conteudo: (
              <PontoDeEquilibrio
                custos={custos}
                receitas={receitas}
                capacidade={evento.capacidade}
                referencia={referenciaDeTicket}
              />
            ),
          },
          ] satisfies Array<DefinicaoAba | false>
        ).flatMap((aba) => (aba === false ? [] : [aba]))}
      />

      {/* Os formulários só montam quando abrem (DESAFIOS.md 1.17). */}
      {folhaAberta ? (
        <FolhaDaFesta
          eventoId={evento.id}
          nomeDoEvento={evento.nome}
          linhas={folha}
          podeEditar={podeEditar}
          aoFechar={() => setFolhaAberta(false)}
        />
      ) : null}
      {editando ? (
        <FormularioDeEvento
          aberto
          modo="editar"
          origem={evento}
          timezone={timezone}
          aoFechar={() => setEditando(false)}
          aoSalvar={() => {
            setEditando(false)
            /*
             * `router.refresh()` e não `revalidatePath`: o cabeçalho vem do
             * Server Component como prop. A regra nº 8 proíbe revalidar depois
             * de editar CÉLULA; aqui a entidade inteira mudou.
             */
            router.refresh()
          }}
          aoArquivar={podeGerir ? () => arquivar.mutate() : undefined}
        />
      ) : null}

      {duplicando ? (
        <FormularioDeEvento
          aberto
          origem={evento}
          aoFechar={() => setDuplicando(false)}
          aoSalvar={(novo) => {
            setDuplicando(false)
            router.push(`/eventos/${novo.id}`)
          }}
        />
      ) : null}
    </Rota>
  )
}

function Meta({ icone, children }: { icone: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 [&>svg]:size-4 [&>svg]:text-tinta3">
      {icone}
      {children}
    </span>
  )
}

function Separador() {
  return (
    <span aria-hidden className="text-tinta4">
      ·
    </span>
  )
}

/**
 * O resumo do evento em vidro: a conta inteira, da esquerda para a direita.
 * Receita prevista − custos previstos = resultado.
 *
 * O resultado fica numa caixa própria, na cor da regra 2: violeta enquanto é
 * previsão ("previsto"), lima depois que alguém apura valores.
 */
function ResumoDoEvento({
  resultado,
  pagoCentavos,
  pendentes,
}: {
  resultado: {
    orcado: ReturnType<typeof calcularCenario>
    realizado: ReturnType<typeof calcularCenario>
    temRealizado: boolean
  }
  pagoCentavos: number
  pendentes: number
}) {
  const { orcado, realizado, temRealizado } = resultado
  const recebido = realizado.receitaBruta
  const fracaoRecebida = orcado.receitaBruta > 0 ? recebido / orcado.receitaBruta : 0
  const fracaoPaga = orcado.custoTotal > 0 ? pagoCentavos / orcado.custoTotal : 0
  const vale = temRealizado ? realizado : orcado

  return (
    <Vidro className="grid items-stretch gap-5 px-6.5 py-5 @5xl:grid-cols-[1fr_auto_1fr_auto_minmax(15rem,1.15fr)] @5xl:gap-4">
      <Parcela rotulo="Receita prevista" valor={orcado.receitaBruta}>
        <Barra fracao={fracaoRecebida} altura="sm" className="mb-2.5 mt-3" />
        <Valor centavos={recebido} className="text-tinta2" /> recebido ·{' '}
        {Math.round(fracaoRecebida * 100)}%
      </Parcela>
      <Operador>−</Operador>
      <Parcela rotulo="Custos previstos" valor={orcado.custoTotal}>
        <Barra fracao={fracaoPaga} altura="sm" className="mb-2.5 mt-3" />
        <Valor centavos={pagoCentavos} className="text-tinta2" /> pago
        {pendentes > 0 ? (
          <>
            {' · '}
            <span className="font-medium text-atencao">{pendentes} em aberto</span>
          </>
        ) : null}
      </Parcela>
      <Operador>=</Operador>

      <div
        className={cn(
          'flex flex-col justify-center gap-1.5 rounded-[var(--raio-medio)] border px-4 py-3.5',
          temRealizado
            ? 'border-acento-borda bg-[rgba(188,242,63,0.07)]'
            : 'border-violeta-borda bg-[rgba(169,139,255,0.09)]',
        )}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="rotulo !text-tinta2">
            {temRealizado ? 'Resultado apurado' : 'Resultado previsto'}
          </span>
          {!temRealizado ? <span className="text-2xs font-semibold text-previsto/85">previsto</span> : null}
        </span>
        <Valor
          centavos={vale.resultado}
          lucro={temRealizado}
          previsto={!temRealizado}
          className="cifra text-2xl"
        />
        <span className="text-xs text-tinta2">
          margem{' '}
          {vale.receitaBruta !== 0 ? <Percentual bps={vale.margemBps} /> : '—'}
          {temRealizado ? (
            <>
              {' · previsto '}
              <Valor centavos={orcado.resultado} />
            </>
          ) : (
            ' · real ainda não apurado'
          )}
        </span>
      </div>
    </Vidro>
  )
}

function Parcela({
  rotulo,
  valor,
  children,
}: {
  rotulo: string
  valor: number
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col justify-center">
      <span className="rotulo">{rotulo}</span>
      <Valor centavos={valor} className="cifra mt-2 text-xl text-tinta-forte" />
      <span className="text-xs text-tinta3">{children}</span>
    </div>
  )
}

function Operador({ children }: { children: string }) {
  return (
    <span aria-hidden className="hidden self-center text-xl font-light text-tinta3 @5xl:block">
      {children}
    </span>
  )
}

