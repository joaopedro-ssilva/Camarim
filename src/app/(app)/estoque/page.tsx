import { notFound } from 'next/navigation'
import { TelaDeEstoque } from '@/components/estoque/tela-de-estoque'
import { hojeISO } from '@/lib/dates'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/estoque/service/estoque.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Estoque' }

/**
 * O estoque da produtora.
 *
 * Membro restrito não abre esta tela: ele foi chamado para cuidar de eventos, e
 * lança o que levou e o que sobrou na folha do evento dele. Aqui estão as compras
 * e as contagens da produtora inteira.
 */
export default async function PaginaDeEstoque() {
  const contexto = await getContextoOrg()
  if (!contexto.ajustes.mostrarEstoque || contexto.restrito) notFound()

  const itens = await servico.listarItens({ incluirInativos: true })
  return (
    <TelaDeEstoque
      inicial={itens}
      hoje={hojeISO(contexto.timezone)}
      podeCadastrar={podeExecutar(contexto, 'gerenciar_cadastros')}
      podeLancar={podeExecutar(contexto, 'editar_dados')}
    />
  )
}
