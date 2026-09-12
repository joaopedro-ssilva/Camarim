import { AcoesDoInicio } from '@/components/inicio/acoes-do-inicio'
import { Agenda } from '@/components/inicio/agenda'
import { FilaDeAtencao, type ItemDeAtencao } from '@/components/inicio/fila-de-atencao'
import type { MesNoGrafico } from '@/components/inicio/grafico-de-meses'
import { Indicadores } from '@/components/inicio/indicadores'
import { ResultadoDoMes } from '@/components/inicio/resultado-do-mes'
import { RodapeDeContexto } from '@/components/inicio/rodape-de-contexto'
import {
  dataISODeInstante,
  diferencaEmDias,
  formatarMesAno,
  formatarMesCurto,
  hojeISO,
  partesNoTimezone,
  primeiroDiaDoMes,
  ultimoDiaDoMes,
  ultimosMeses,
} from '@/lib/dates'
import { razaoEmBps, somarLista } from '@/lib/money'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import { calcularPontoDeEquilibrio } from '@/modules/relatorios/domain/calculos'
import type { EventoNaLista } from '@/modules/eventos/types'

export const runtime = 'nodejs'
export const metadata = { title: 'Início' }

/**
 * Quantos meses o gráfico de evolução mostra.
 *
 * Doze, como pede a seção 8 da especificação. Também é o que preenche a largura
 * do bloco com informação em vez de vão: seis barras deixavam um buraco no meio
 * da composição, e buraco em ferramenta densa é desperdício de tela.
 */
const MESES_NO_HISTORICO = 12

/**
 * Início — a mesa de operação.
 *
 * A tela responde, de cima para baixo, a quatro perguntas na ordem em que um
 * produtor as faz: como está o mês, o que devo, quando é a próxima, e o que
 * está errado agora.
 *
 * A hierarquia é 1 dominante + 3 de apoio + 2 listas — e não seis blocos de
 * peso igual. Estrutura sai de régua, espaçamento e tamanho de tipo.
 *
 * Tudo é calculado no servidor, uma vez, com as mesmas funções puras que o
 * resto do sistema usa. Nenhum número desta tela tem fórmula própria.
 */
export default async function PaginaDeInicio() {
  const contexto = await getContextoOrg()
  const agora = partesNoTimezone(new Date(), contexto.timezone)
  const hoje = hojeISO(contexto.timezone)

  const meses = ultimosMeses(MESES_NO_HISTORICO, contexto.timezone)
  const primeiroMes = meses[0] ?? { ano: agora.ano, mes: agora.mes }

  /*
   * Uma consulta cobre a janela inteira do histórico, e o agrupamento por mês
   * acontece em memória. Antes eram duas consultas (mês corrente e anterior);
   * agora é uma só, e ela ainda alimenta o gráfico de evolução de graça.
   */
  const [doPeriodo, proximos, pendencias, referenciaDeTicket] = await Promise.all([
    servicoDeEventos.paraAgregacao(
      primeiroDiaDoMes(primeiroMes.ano, primeiroMes.mes),
      ultimoDiaDoMes(agora.ano, agora.mes),
    ),
    servicoDeEventos.proximos(4),
    servicoDeCustos.listarPendencias(),
    servicoDeEventos.ticketMedioDeReferencia(),
  ])

  /** O cenário que vale para cada evento: realizado onde houve apuração. */
  const valeAgora = (evento: EventoNaLista) =>
    (evento.temRealizado ? evento.realizado : evento.orcado).resultado

  const porMes = new Map<string, EventoNaLista[]>()
  for (const evento of doPeriodo) {
    const partes = partesNoTimezone(evento.dataInicio, contexto.timezone)
    const chave = `${partes.ano}-${partes.mes}`
    porMes.set(chave, [...(porMes.get(chave) ?? []), evento])
  }

  const anoAnterior = agora.mes === 1 ? agora.ano - 1 : agora.ano
  const mesAnterior = agora.mes === 1 ? 12 : agora.mes - 1

  const doMes = porMes.get(`${agora.ano}-${agora.mes}`) ?? []
  const doMesAnterior = porMes.get(`${anoAnterior}-${mesAnterior}`) ?? []

  const resultado = somarLista(doMes.map(valeAgora))
  const resultadoAnterior = somarLista(doMesAnterior.map(valeAgora))
  const orcadoDoMes = somarLista(doMes.map((evento) => evento.orcado.resultado))
  const apurados = doMes.filter((evento) => evento.temRealizado)
  const realizadoDoMes = somarLista(apurados.map((evento) => evento.realizado.resultado))

  const historico: MesNoGrafico[] = meses.map(({ ano, mes }) => ({
    ano,
    mes,
    rotulo: formatarMesCurto(ano, mes).split('/')[0] ?? '',
    resultado: somarLista((porMes.get(`${ano}-${mes}`) ?? []).map(valeAgora)),
    atual: ano === agora.ano && mes === agora.mes,
  }))

  // Sem mês anterior com movimento, não há comparação honesta a fazer.
  const variacaoBps =
    resultadoAnterior === 0
      ? null
      : razaoEmBps(resultado - resultadoAnterior, Math.abs(resultadoAnterior))

  const vencidas = pendencias.filter(
    (conta) => conta.dataVencimento !== null && conta.dataVencimento < hoje,
  )

  const proximo = proximos[0] ?? null
  const diasAteProximo = proximo
    ? diferencaEmDias(hoje, dataISODeInstante(proximo.dataInicio, contexto.timezone))
    : null

  /**
   * Ponto de equilíbrio da próxima festa, com o ticket médio do último evento
   * apurado como referência. Mesma função pura do simulador da tela do evento —
   * o número daqui e o de lá não têm como divergir.
   */
  const equilibrio =
    proximo && referenciaDeTicket
      ? calcularPontoDeEquilibrio({
          ticketMedioCentavos: referenciaDeTicket.centavos,
          outrasReceitasCentavos: proximo.receitaNaoBilheteriaPrevistaCentavos,
          custoFixoCentavos: proximo.orcado.custoFixo,
          impostoBps: proximo.percentualImpostoBps,
          percentuaisVariaveisBps: proximo.somaPercentuaisBps,
        })
      : null

  const itensDeAtencao: ItemDeAtencao[] = [
    ...vencidas.slice(0, 4).map<ItemDeAtencao>((conta) => ({
      tipo: 'conta-vencida',
      id: `conta-${conta.id}`,
      custoId: conta.id,
      descricao: conta.descricao,
      eventoId: conta.eventoId,
      eventoNome: conta.eventoNome,
      valorCentavos: conta.valorEmAbertoCentavos,
      dataVencimento: conta.dataVencimento as string,
    })),
    ...doMes
      .filter((evento) => evento.status === 'realizado' && !evento.temRealizado)
      .slice(0, 3)
      .map<ItemDeAtencao>((evento) => ({
        tipo: 'sem-apuracao',
        id: `apurar-${evento.id}`,
        eventoId: evento.id,
        eventoNome: evento.nome,
      })),
  ]

  // Futuro primeiro, passado recente depois: a ordenação decrescente por data
  // já entrega isso sem precisar de dois grupos visuais.
  const agenda = [...new Map([...proximos, ...doMes].map((e) => [e.id, e])).values()]
    .sort((a, b) => b.dataInicio.valueOf() - a.dataInicio.valueOf())
    .slice(0, 7)

  const podeEditar = podeExecutar(contexto.papel, 'editar_dados')

  return (
    /*
     * Largura máxima CENTRALIZADA.
     *
     * Encostada à esquerda, num monitor grande a tela abria com meio metro de
     * vazio à direita e parecia recuada. O teto mantém a linha da agenda legível
     * de ponta a ponta; o `mx-auto` mantém a composição no meio do campo de
     * visão, que é onde o olho já está.
     */
    <div className="mx-auto w-full max-w-rota">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-linha px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold tracking-tight text-tinta">Início</h1>
          {/* Sem repetir o nome da organização: ele já está na barra lateral,
              e o que muda de contexto aqui é o mês. */}
          <p className="mt-0.5 text-xs text-tinta3">{formatarMesAno(agora.ano, agora.mes)}</p>
        </div>
        <AcoesDoInicio podeEditar={podeEditar} />
      </header>

      <ResultadoDoMes
        resultado={resultado}
        orcado={orcadoDoMes}
        realizado={realizadoDoMes}
        eventosApurados={apurados.length}
        totalDeEventos={doMes.length}
        variacaoBps={variacaoBps}
        nomeDoMesAnterior={formatarMesAno(anoAnterior, mesAnterior).replace(/ de \d{4}$/, '')}
        historico={historico}
      />

      <Indicadores
        totalEmAberto={somarLista(pendencias.map((conta) => conta.valorEmAbertoCentavos))}
        contasEmAberto={pendencias.length}
        contasVencidas={vencidas.length}
        proximo={proximo}
        diasAteProximo={diasAteProximo}
        equilibrio={equilibrio}
        timezone={contexto.timezone}
      />

      <Agenda eventos={agenda} timezone={contexto.timezone} podeEditar={podeEditar} />

      <FilaDeAtencao itens={itensDeAtencao} hoje={hoje} podeEditar={podeEditar} />

      <RodapeDeContexto timezone={contexto.timezone} />
    </div>
  )
}
