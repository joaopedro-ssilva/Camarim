import { ListaDeLocais } from '@/components/cadastros/lista-de-locais'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/locais/service/local.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Locais' }

export default async function PaginaDeLocais() {
  const contexto = await getContextoOrg()
  const locais = await servico.listar({ incluirInativos: true })

  return (
    <ListaDeLocais
      inicial={locais}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
