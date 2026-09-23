import { ListaDeEventos } from '@/components/eventos/lista-de-eventos'
import { hojeISO } from '@/lib/dates'
import { getContextoOrg } from '@/lib/tenant'
import { podeExecutar } from '@/lib/papeis'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Eventos' }

/**
 * Server Component: carrega o dado inicial da rota UMA vez e entrega pronto ao
 * cliente (secao 9). Daqui para a frente, filtro, ordenacao e acoes sao estado
 * local — nenhum deles volta ao servidor para redesenhar a tela.
 *
 * `?novo=1` e a unica coisa que a URL carrega, e nao e filtro: e a intencao
 * vinda do atalho N do inicio. Lida aqui no servidor, o cliente nao precisa de
 * useSearchParams nem de Suspense so para isso.
 */
export default async function PaginaDeEventos({
  searchParams,
}: {
  searchParams: Promise<{ novo?: string }>
}) {
  const [contexto, eventos, parametros] = await Promise.all([
    getContextoOrg(),
    servicoDeEventos.listar({}),
    searchParams,
  ])

  const podeEditar = podeExecutar(contexto.papel, 'editar_dados')

  return (
    <ListaDeEventos
      inicial={eventos}
      timezone={contexto.timezone}
      hoje={hojeISO(contexto.timezone)}
      podeEditar={podeEditar}
      abrirFormulario={podeEditar && parametros.novo === '1'}
    />
  )
}
