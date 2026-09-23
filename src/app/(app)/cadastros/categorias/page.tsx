import {
  ListaDeCategorias,
  type EmAbertoDaCategoria,
} from '@/components/cadastros/lista-de-categorias'
import { formatarMesAno, partesNoTimezone } from '@/lib/dates'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/categorias/service/categoria.service'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Categorias' }

/**
 * Categorias com o que cada uma pesa: o que se deve (contas em aberto, da
 * organização inteira) e o que entrou no mês (receita recebida). Somado aqui,
 * uma vez, com os services dos donos de cada dado — a tela só desenha.
 */
export default async function PaginaDeCategorias() {
  const contexto = await getContextoOrg()
  const agora = partesNoTimezone(new Date(), contexto.timezone)

  const [categorias, pendencias, recebidas] = await Promise.all([
    servico.listar({ incluirInativas: true }),
    servicoDeCustos.listarPendencias(),
    servicoDeReceitas.recebidoPorCategoriaNoMes(agora.ano, agora.mes),
  ])

  const emAbertoPorCategoria: Record<string, EmAbertoDaCategoria> = {}
  for (const conta of pendencias) {
    const atual = emAbertoPorCategoria[conta.categoriaId] ?? { contas: 0, centavos: 0 }
    atual.contas += 1
    atual.centavos += conta.valorEmAbertoCentavos
    emAbertoPorCategoria[conta.categoriaId] = atual
  }

  const recebidoPorCategoria: Record<string, number> = {}
  for (const item of recebidas) recebidoPorCategoria[item.categoriaId] = item.recebidoCentavos

  return (
    <ListaDeCategorias
      inicial={categorias}
      podeEditar={podeExecutar(contexto.papel, 'gerenciar_cadastros')}
      emAbertoPorCategoria={emAbertoPorCategoria}
      recebidoPorCategoria={recebidoPorCategoria}
      nomeDoMes={formatarMesAno(agora.ano, agora.mes).replace(/ de \d{4}$/, '')}
    />
  )
}
