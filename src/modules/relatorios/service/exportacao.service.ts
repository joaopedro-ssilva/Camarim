/**
 * Exportação do evento em CSV (fase 10 / seção 8).
 *
 * Gerada no servidor e baixada direto, sem PDF. O service só orquestra: quem
 * monta o texto é `domain/csv`, que é puro e testado, e quem calcula os totais
 * são as mesmas funções puras de `domain/calculos` que a tela usa. O arquivo
 * exportado não pode discordar da tela de onde saiu.
 *
 * Este módulo não tem repository: ele lê pelos SERVICES dos outros módulos,
 * como a regra nº 2 exige.
 */
import { dataISODeInstante } from '@/lib/dates'
import { formatarPercentual } from '@/lib/money'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import { ROTULO_STATUS_PAGAMENTO, ROTULO_TIPO_VALOR } from '@/modules/custos/schema'
import { APURADO, PREVISTO } from '../domain/cenario'
import { dataParaCsv, montarCsv, nomeDeArquivo, valorParaCsv } from '../domain/csv'

export interface ArquivoExportado {
  nome: string
  conteudo: string
}

/**
 * Uma planilha com três blocos: receitas, custos e o resumo.
 *
 * Blocos e não três arquivos, porque quem exporta quer conferir o evento com o
 * extrato numa tela só. A linha em branco entre eles é o que o Excel usa para
 * separar regiões quando o usuário clica em "formatar como tabela".
 */
export async function exportarEvento(eventoId: string): Promise<ArquivoExportado> {
  const contexto = await getContextoOrg()

  const [evento, custos, receitas] = await Promise.all([
    servicoDeEventos.obter(eventoId),
    servicoDeCustos.listarDoEvento(eventoId),
    servicoDeReceitas.listarDoEvento(eventoId),
  ])

  const linhas: Array<Array<string | number | null>> = []

  linhas.push(['Evento', evento.nome])
  linhas.push(['Data', dataParaCsv(dataISODeInstante(evento.dataInicio, contexto.timezone))])
  if (evento.localNome) linhas.push(['Local', evento.localNome])
  linhas.push(['Imposto', formatarPercentual(evento.percentualImpostoBps)])
  linhas.push([])

  linhas.push(['RECEITAS'])
  linhas.push(['Categoria', 'Descrição', 'Bilheteria', 'Previsto', 'Realizado'])
  for (const receita of receitas) {
    linhas.push([
      receita.categoriaNome,
      receita.descricao,
      receita.ehBilheteria ? 'Sim' : 'Não',
      valorParaCsv(receita.valorPrevistoCentavos),
      // Vazio, e não zero: "não apurado" e "apurou e deu zero" são diferentes,
      // e essa distinção é o ponto do produto inteiro.
      receita.valorRealizadoCentavos === null
        ? ''
        : valorParaCsv(receita.valorRealizadoCentavos),
    ])
  }
  linhas.push([])

  linhas.push(['CUSTOS'])
  linhas.push([
    'Categoria',
    'Descrição',
    'Pessoa',
    'Tipo',
    PREVISTO,
    'Realizado',
    'Vencimento',
    'Status',
    'Pagamento',
  ])
  for (const custo of custos) {
    const ehPercentual = custo.tipoValor === 'percentual'
    linhas.push([
      custo.categoriaNome,
      custo.descricao,
      custo.pessoaNome ?? '',
      ROTULO_TIPO_VALOR[custo.tipoValor],
      // Linha percentual não tem valor orçado em reais: o que ela tem é a
      // alíquota. Escrever um valor aqui inventaria um número.
      ehPercentual
        ? formatarPercentual(custo.percentualBps)
        : valorParaCsv(custo.valorOrcadoCentavos),
      ehPercentual || custo.valorRealizadoCentavos === null
        ? ''
        : valorParaCsv(custo.valorRealizadoCentavos),
      custo.dataVencimento ? dataParaCsv(custo.dataVencimento) : '',
      ROTULO_STATUS_PAGAMENTO[custo.statusPagamento],
      custo.dataPagamento ? dataParaCsv(custo.dataPagamento) : '',
    ])
  }
  linhas.push([])

  linhas.push(['RESUMO', PREVISTO, APURADO])
  linhas.push([
    'Receita bruta',
    valorParaCsv(evento.orcado.receitaBruta),
    evento.temRealizado ? valorParaCsv(evento.realizado.receitaBruta) : '',
  ])
  linhas.push([
    'Imposto',
    valorParaCsv(evento.orcado.imposto),
    evento.temRealizado ? valorParaCsv(evento.realizado.imposto) : '',
  ])
  linhas.push([
    'Receita líquida',
    valorParaCsv(evento.orcado.receitaLiquida),
    evento.temRealizado ? valorParaCsv(evento.realizado.receitaLiquida) : '',
  ])
  linhas.push([
    'Custo fixo',
    valorParaCsv(evento.orcado.custoFixo),
    evento.temRealizado ? valorParaCsv(evento.realizado.custoFixo) : '',
  ])
  linhas.push([
    'Custo percentual',
    valorParaCsv(evento.orcado.custoPercentual),
    evento.temRealizado ? valorParaCsv(evento.realizado.custoPercentual) : '',
  ])
  linhas.push([
    'Custo total',
    valorParaCsv(evento.orcado.custoTotal),
    evento.temRealizado ? valorParaCsv(evento.realizado.custoTotal) : '',
  ])
  linhas.push([
    'Resultado',
    valorParaCsv(evento.orcado.resultado),
    evento.temRealizado ? valorParaCsv(evento.realizado.resultado) : '',
  ])
  linhas.push([
    'Margem',
    formatarPercentual(evento.orcado.margemBps),
    evento.temRealizado ? formatarPercentual(evento.realizado.margemBps) : '',
  ])

  if (evento.publicoTotal > 0) {
    linhas.push([])
    linhas.push(['PÚBLICO'])
    linhas.push(['Pagantes', evento.publicoPagante ?? 0])
    linhas.push(['Cortesias', evento.publicoCortesia ?? 0])
    linhas.push(['Ticket médio', valorParaCsv(evento.ticketMedioCentavos)])
  }

  return {
    nome: nomeDeArquivo(evento.nome, dataISODeInstante(evento.dataInicio, contexto.timezone)),
    conteudo: montarCsv(linhas),
  }
}
