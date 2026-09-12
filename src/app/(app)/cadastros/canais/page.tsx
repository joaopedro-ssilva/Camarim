import { ListaDeCanais } from '@/components/cadastros/lista-de-canais'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/canais/service/canal.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Canais' }

export default async function PaginaDeCanais() {
  const contexto = await getContextoOrg()
  const canais = await servico.listar({ incluirInativos: true })

  return (
    <ListaDeCanais
      inicial={canais}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
