import { notFound } from 'next/navigation'
import { VisaoDoEvento } from '@/components/eventos/visao-do-evento'
import { ehErroApp } from '@/lib/erros'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDeCronograma from '@/modules/cronograma/service/cronograma.service'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeEstoque from '@/modules/estoque/service/estoque.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDePessoas from '@/modules/pessoas/service/pessoa.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'

export const runtime = 'nodejs'

type Contexto = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Contexto) {
  try {
    const evento = await servicoDeEventos.obter((await params).id)
    return { title: evento.nome }
  } catch {
    return { title: 'Evento' }
  }
}

/**
 * Carrega TUDO que as abas precisam, de uma vez (seção 9). Trocar de aba depois
 * disso é estado local e não pode mostrar indicador de carregamento nenhum.
 *
 * `Promise.all` aqui é seguro: cada service abre a sua própria conexão pelo
 * pool. O que não pode ser paralelo é comando dentro de UMA transação.
 */
export default async function PaginaDoEvento({ params }: Contexto) {
  const { id } = await params
  const contexto = await getContextoOrg()

  try {
    const [
      evento,
      custos,
      receitas,
      categorias,
      pessoas,
      referenciaDeTicket,
      cronograma,
      canais,
      papel,
      folha,
    ] = await Promise.all([
        servicoDeEventos.obter(id),
        servicoDeCustos.listarDoEvento(id),
        servicoDeReceitas.listarDoEvento(id),
        servicoDeCategorias.listar({}),
        servicoDePessoas.listarParaSelecao(),
        // Ticket médio do último evento apurado: referência do simulador.
        servicoDeEventos.ticketMedioDeReferencia(id),
        // O cronograma vem junto: trocar de aba não pode buscar nada (seção 9).
        servicoDeCronograma.doEvento(id),
        servicoDeCanais.listar({}),
        servicoDeEventos.meuPapelNoEvento(id),
        // A folha de estoque também vem junto: abrir o modal não busca nada.
        contexto.ajustes.mostrarEstoque ? servicoDeEstoque.folhaDoEvento(id) : Promise.resolve([]),
      ])

    return (
      <VisaoDoEvento
        evento={evento}
        custosIniciais={custos}
        receitasIniciais={receitas}
        categoriasDeCusto={categorias.filter((categoria) => categoria.natureza === 'custo')}
        categoriasDeReceita={categorias.filter((categoria) => categoria.natureza === 'receita')}
        pessoas={pessoas}
        referenciaDeTicket={referenciaDeTicket}
        cronograma={cronograma}
        canais={canais}
        timezone={contexto.timezone}
        ajustes={contexto.ajustes}
        folhaInicial={folha}
        podeEditar={papel === 'editor'}
        podeGerir={podeExecutar(contexto, 'editar_dados')}
      />
    )
  } catch (erro) {
    if (ehErroApp(erro) && erro.codigo === 'nao_encontrado') notFound()
    throw erro
  }
}
