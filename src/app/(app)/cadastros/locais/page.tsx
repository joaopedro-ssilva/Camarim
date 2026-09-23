import { ListaDeLocais, type HistoricoDoLocal } from '@/components/cadastros/lista-de-locais'
import { dataISODeInstante, formatarDataCurta, hojeISO } from '@/lib/dates'
import { dividirPor, somarLista } from '@/lib/money'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import { entraNasAgregacoes } from '@/modules/eventos/domain/evento'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servico from '@/modules/locais/service/local.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Locais' }

/** Quantos eventos passados cada cartão lista. */
const ULTIMOS_NO_CARTAO = 3

/**
 * Locais com o histórico de cada casa (design system, tela Locais): quantas
 * festas já aconteceram ali, o resultado médio, a próxima e as últimas.
 *
 * Calculado aqui, uma vez, sobre a lista de eventos que o service de eventos já
 * entrega com o resultado pronto — nenhuma fórmula nova, só agrupamento.
 */
export default async function PaginaDeLocais() {
  const contexto = await getContextoOrg()
  const [locais, eventos] = await Promise.all([
    servico.listar({ incluirInativos: true }),
    servicoDeEventos.listar({}),
  ])

  const hoje = hojeISO(contexto.timezone)
  const historico: Record<string, HistoricoDoLocal> = {}

  for (const local of locais) {
    const daCasa = eventos
      .filter((evento) => evento.localId === local.id && entraNasAgregacoes(evento))
      .sort((a, b) => a.dataInicio.valueOf() - b.dataInicio.valueOf())

    const passados = daCasa.filter(
      (evento) => dataISODeInstante(evento.dataInicio, contexto.timezone) < hoje,
    )
    const futuros = daCasa.filter(
      (evento) => dataISODeInstante(evento.dataInicio, contexto.timezone) >= hoje,
    )
    const realizados = daCasa.filter((evento) => evento.status === 'realizado')
    const apurados = realizados.filter((evento) => evento.temRealizado)
    const proximo = futuros[0]

    historico[local.id] = {
      realizados: realizados.length,
      resultadoMedioCentavos:
        apurados.length > 0
          ? dividirPor(somarLista(apurados.map((evento) => evento.realizado.resultado)), apurados.length)
          : null,
      proximo: proximo
        ? {
            data: formatarDataCurta(proximo.dataInicio, contexto.timezone),
            ehHoje: dataISODeInstante(proximo.dataInicio, contexto.timezone) === hoje,
            nome: proximo.nome,
            id: proximo.id,
          }
        : null,
      ultimos: passados
        .slice(-ULTIMOS_NO_CARTAO)
        .reverse()
        .map((evento) => ({
          id: evento.id,
          data: formatarDataCurta(evento.dataInicio, contexto.timezone),
          nome: evento.nome,
          resultadoCentavos: (evento.temRealizado ? evento.realizado : evento.orcado).resultado,
          apurado: evento.temRealizado,
        })),
    }
  }

  return (
    <ListaDeLocais
      inicial={locais}
      historico={historico}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
