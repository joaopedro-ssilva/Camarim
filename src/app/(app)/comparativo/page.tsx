import { ComparativoDeEventos } from '@/components/relatorios/comparativo-de-eventos'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Comparativo' }

/**
 * Comparativo entre eventos.
 *
 * Server Component: carrega a lista UMA vez e entrega pronta (seção 9). Daqui
 * em diante período e ordenação são estado local — nenhum deles volta ao
 * servidor para redesenhar a tela.
 *
 * A lista vai INTEIRA para o cliente, sem filtrar cancelado aqui: ela alimenta
 * a mesma chave de cache da tela de eventos, que precisa mostrar cancelado. O
 * recorte de agregação acontece no componente, com a função de domínio.
 *
 * Nenhum cálculo novo: receita, custo, resultado, margem e ticket médio já vêm
 * das mesmas funções puras que o resto do sistema usa. Um relatório que refaz
 * a conta por conta própria é um relatório que discorda da tela do evento.
 */
export default async function PaginaDeComparativo() {
  const [contexto, eventos] = await Promise.all([
    getContextoOrg(),
    servicoDeEventos.listar({}),
  ])

  return <ComparativoDeEventos inicial={eventos} timezone={contexto.timezone} />
}
