import { ListaDePessoas } from '@/components/cadastros/lista-de-pessoas'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/pessoas/service/pessoa.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Pessoas' }

export default async function PaginaDePessoas() {
  const contexto = await getContextoOrg()
  const pessoas = await servico.listar({ incluirInativas: true })

  return (
    <ListaDePessoas
      inicial={pessoas}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
    />
  )
}
