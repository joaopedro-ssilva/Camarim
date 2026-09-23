import { ListaDeCanais, type ResumoDosCanais } from '@/components/cadastros/lista-de-canais'
import {
  formatarMesAno,
  partesNoTimezone,
  primeiroDiaDoMes,
  ultimoDiaDoMes,
} from '@/lib/dates'
import { aplicarBps, somarLista } from '@/lib/money'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/canais/service/canal.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import { ticketMedio } from '@/modules/relatorios/domain/calculos'

export const runtime = 'nodejs'
export const metadata = { title: 'Canais' }

/**
 * Canais (design system, tela Canais): de onde vem cada pagante e quanto cada
 * canal cobra por isso.
 *
 * O resumo do mês sai dos services donos de cada dado — eventos (pagantes e
 * bilheteria apurados) e receitas (recebido por canal) — e das mesmas funções
 * puras do resto do sistema. A taxa aqui é INFORMATIVA: ainda não entra no
 * resultado do evento (DESAFIOS.md 1.37).
 */
export default async function PaginaDeCanais() {
  const contexto = await getContextoOrg()
  const agora = partesNoTimezone(new Date(), contexto.timezone)

  const [canais, eventosDoMes, recebidoPorCanal] = await Promise.all([
    servico.listar({ incluirInativos: true }),
    servicoDeEventos.paraAgregacao(
      primeiroDiaDoMes(agora.ano, agora.mes),
      ultimoDiaDoMes(agora.ano, agora.mes),
    ),
    servicoDeReceitas.recebidoPorCanalNoMes(agora.ano, agora.mes),
  ])

  const apurados = eventosDoMes.filter((evento) => evento.temRealizado)
  const pagantes = apurados.reduce((soma, evento) => soma + (evento.publicoPagante ?? 0), 0)
  const bilheteria = somarLista(apurados.map((evento) => evento.receitaBilheteriaRealizadaCentavos))

  const porCanal: ResumoDosCanais['porCanal'] = {}
  for (const item of recebidoPorCanal) {
    porCanal[item.canalId] = { recebidoCentavos: item.recebidoCentavos, lancamentos: item.lancamentos }
  }
  const taxas = somarLista(
    canais.map((canal) => aplicarBps(porCanal[canal.id]?.recebidoCentavos ?? 0, canal.taxaBps)),
  )
  const vendidoPorCanal = somarLista(recebidoPorCanal.map((item) => item.recebidoCentavos))

  const resumo: ResumoDosCanais = {
    nomeDoMes: formatarMesAno(agora.ano, agora.mes).replace(/ de \d{4}$/, ''),
    pagantes,
    eventosApurados: apurados.length,
    bilheteriaCentavos: bilheteria,
    ticketMedioCentavos: ticketMedio(bilheteria, pagantes),
    taxasCentavos: taxas,
    vendidoPorCanalCentavos: vendidoPorCanal,
    porCanal,
  }

  return (
    <ListaDeCanais
      inicial={canais}
      resumo={resumo}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
