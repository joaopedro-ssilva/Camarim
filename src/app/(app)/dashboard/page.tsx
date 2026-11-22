import { estaAbaixoDoMinimo } from '@/modules/estoque/domain/estoque'
import * as servicoDeEstoque from '@/modules/estoque/service/estoque.service'
import { AcoesDoInicio } from '@/components/inicio/acoes-do-inicio'
import { Agenda } from '@/components/inicio/agenda'
import { AvisosDoInicio } from '@/components/inicio/avisos-do-inicio'
import type { MesNoGrafico } from '@/components/inicio/grafico-de-meses'
import { Indicadores } from '@/components/inicio/indicadores'
import { ResultadoDoMes } from '@/components/inicio/resultado-do-mes'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import {
  dataISODeInstante,
  diaDaSemana,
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
import { valorAReceber } from '@/modules/receitas/domain/recebimento'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import * as servicoDeRecorrentes from '@/modules/recorrentes/service/recorrente.service'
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
  const verEstoque = contexto.ajustes.mostrarEstoque && !contexto.restrito
  // Custo fixo só conta como "a pagar" onde existe a fila e o Mensal para resolvê-lo.
  const verFixos = contexto.ajustes.mostrarContasAPagar && contexto.ajustes.mostrarMensal
  const [doPeriodo, proximos, pendencias, contasFixas, aReceber, referenciaDeTicket, itensDeEstoque] = await Promise.all([
    servicoDeEventos.paraAgregacao(
      primeiroDiaDoMes(primeiroMes.ano, primeiroMes.mes),
      ultimoDiaDoMes(agora.ano, agora.mes),
    ),
    servicoDeEventos.proximos(4),
    servicoDeCustos.listarPendencias(),
    verFixos ? servicoDeRecorrentes.contasEmAberto() : Promise.resolve([]),
    contexto.ajustes.mostrarContasAPagar ? servicoDeReceitas.listarAReceber() : Promise.resolve([]),
    servicoDeEventos.ticketMedioDeReferencia(),
    verEstoque ? servicoDeEstoque.listarItens() : Promise.resolve([]),
  ])
  const abaixoDoMinimo = itensDeEstoque.filter((item) =>
    estaAbaixoDoMinimo(item.saldo, item.estoqueMinimo),
  )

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
  const fixasVencidas = contasFixas.filter(
    (conta) => conta.dataVencimento !== null && conta.dataVencimento < hoje,
  )
  const recebimentosAtrasados = aReceber.filter((conta) => conta.recebeEm < hoje)
  const totalEmAberto =
    somarLista(pendencias.map((conta) => conta.valorEmAbertoCentavos)) +
    somarLista(contasFixas.map((conta) => conta.emAbertoCentavos))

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
          percentuaisVariaveisBps: proximo.somaPercentuaisBps,
        })
      : null

  /*
   * Os avisos do design system ("Vazio e avisos"): contas vencidas e festas que
   * já aconteceram sem apuração. Agregados em uma faixa cada — uma lista de
   * sete linhas repetindo "vencida" competiria com a agenda.
   */
  const semApuracao = doMes.filter((evento) => evento.status === 'realizado' && !evento.temRealizado)
  const eventosComVencida = new Set(vencidas.map((conta) => conta.eventoId))
  const primeiraVencida = vencidas[0]

  // Futuro primeiro, passado recente depois: a ordenação decrescente por data
  // já entrega isso sem precisar de dois grupos visuais.
  const agenda = [...new Map([...proximos, ...doMes].map((e) => [e.id, e])).values()]
    .sort((a, b) => b.dataInicio.valueOf() - a.dataInicio.valueOf())
    .slice(0, 7)

  const podeEditar = podeExecutar(contexto, 'editar_dados')

  const nomeDoDia = DIAS_DA_SEMANA[diaDaSemana(hoje)] ?? ''

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Início"
        apoio={`${formatarMesAno(agora.ano, agora.mes)} · ${nomeDoDia}, ${agora.dia}`}
        acoes={<AcoesDoInicio podeEditar={podeEditar} />}
      />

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
        totalEmAberto={totalEmAberto}
        contasEmAberto={pendencias.length + contasFixas.length}
        contasVencidas={vencidas.length + fixasVencidas.length}
        proximo={proximo}
        diasAteProximo={diasAteProximo}
        equilibrio={equilibrio}
        ticketDeReferenciaCentavos={referenciaDeTicket?.centavos ?? null}
        timezone={contexto.timezone}
        ajustes={contexto.ajustes}
      />

      <AvisosDoInicio
        vencidas={{
          quantidade: vencidas.length + fixasVencidas.length,
          centavos:
            somarLista(vencidas.map((conta) => conta.valorEmAbertoCentavos)) +
            somarLista(fixasVencidas.map((conta) => conta.emAbertoCentavos)),
          eventos: eventosComVencida.size,
          fixos: fixasVencidas.length,
          /*
           * A fila da organizacao, e nao a primeira conta vencida. O aviso
           * agrega N contas de M festas: mandar para UMA delas respondia so
           * uma parte da pergunta. Com /a-pagar desligado, cai no evento, que
           * continua tendo a aba.
           */
          destino: contexto.ajustes.mostrarContasAPagar
            ? '/a-pagar'
            : primeiraVencida
              ? `/eventos/${primeiraVencida.eventoId}`
              : '/eventos',
        }}
        semApuracao={{
          quantidade: semApuracao.length,
          destino: semApuracao[0] ? `/eventos/${semApuracao[0].id}` : '/eventos',
        }}
        recebimentos={{
          quantidade: recebimentosAtrasados.length,
          centavos: somarLista(recebimentosAtrasados.map(valorAReceber)),
        }}
        estoque={{
          quantidade: abaixoDoMinimo.length,
          nomes: abaixoDoMinimo.slice(0, 3).map((item) => item.nome),
        }}
      />

      <Agenda eventos={agenda} timezone={contexto.timezone} hoje={hoje} podeEditar={podeEditar} />
    </Rota>
  )
}

const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
