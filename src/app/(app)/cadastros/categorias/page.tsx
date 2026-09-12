import { ListaDeCategorias } from '@/components/cadastros/lista-de-categorias'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/categorias/service/categoria.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Categorias' }

export default async function PaginaDeCategorias() {
  const contexto = await getContextoOrg()
  const categorias = await servico.listar({ incluirInativas: true })

  return (
    <ListaDeCategorias
      inicial={categorias}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
