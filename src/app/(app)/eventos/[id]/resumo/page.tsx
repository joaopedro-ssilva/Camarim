import { notFound } from 'next/navigation'
import { ResumoEmUmaPagina, type GrupoDoResumo } from '@/components/eventos/resumo-em-uma-pagina'
import { ehErroApp } from '@/lib/erros'
import { somarLista } from '@/lib/money'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import {
  calcularResultadoDoEvento,
  type LinhaDeCusto,
  type LinhaDeReceita,
} from '@/modules/relatorios/domain/calculos'

export const runtime = 'nodejs'
export const metadata = { title: 'Resumo da festa' }

/**
 * O resultado da festa em uma página, para mandar a alguém.
 *
 * A única saída do sistema era CSV, que serve para conferir com o extrato e não
 * para mostrar a um sócio. Quem faz uma festa por mês quase sempre divide o
 * lucro com alguém, e a conversa acontece no WhatsApp.
 *
 * Os números saem das MESMAS funções puras da tela do evento
 * (`calcularResultadoDoEvento`). Um resumo que refaz a conta por conta própria
 * é um resumo que, um dia, discorda da tela — e aí nenhum dos dois serve.
 */
export default async function PaginaDeResumoDoEvento({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  try {
    const [contexto, evento, custos, receitas] = await Promise.all([
      getContextoOrg(),
      servicoDeEventos.obter(id),
      servicoDeCustos.listarDoEvento(id),
      servicoDeReceitas.listarDoEvento(id),
    ])

    const linhasDeCusto: LinhaDeCusto[] = custos.map((custo) => ({
      tipoValor: custo.tipoValor,
      valorOrcadoCentavos: custo.valorOrcadoCentavos,
      percentualBps: custo.percentualBps,
      valorRealizadoCentavos: custo.valorRealizadoCentavos,
    }))
    const linhasDeReceita: LinhaDeReceita[] = receitas.map((receita) => ({
      ehBilheteria: receita.ehBilheteria,
      valorPrevistoCentavos: receita.valorPrevistoCentavos,
      valorRealizadoCentavos: receita.valorRealizadoCentavos,
    }))

    const resultado = calcularResultadoDoEvento({
      custos: linhasDeCusto,
      receitas: linhasDeReceita,
      impostoBps: evento.percentualImpostoBps,
      publicoPagante: evento.publicoPagante,
      publicoCortesia: evento.publicoCortesia,
    })

    return (
      <ResumoEmUmaPagina
        evento={evento}
        resultado={resultado}
        custos={agrupar(custos)}
        receitas={agrupar(receitas)}
        pagoCentavos={somarLista(custos.map((custo) => custo.valorPagoCentavos ?? 0))}
        contasEmAberto={custos.filter((custo) => custo.statusPagamento === 'pendente').length}
        timezone={contexto.timezone}
        comOrcamento={contexto.ajustes.usarOrcamento}
      />
    )
  } catch (erro) {
    if (ehErroApp(erro) && erro.codigo === 'nao_encontrado') notFound()
    throw erro
  }
}

/**
 * Soma por categoria, mantendo a ordem de maior para menor.
 *
 * Aqui e não no componente porque é o servidor que tem as duas listas inteiras,
 * e porque o resumo não recalcula nada no cliente: ele é um retrato.
 */
function agrupar(
  linhas: ReadonlyArray<{
    categoriaId: string
    categoriaNome: string
    categoriaCor: string | null
    valorOrcadoCentavos?: number
    valorPrevistoCentavos?: number
    valorRealizadoCentavos: number | null
  }>,
): GrupoDoResumo[] {
  const mapa = new Map<string, GrupoDoResumo>()
  for (const linha of linhas) {
    const previsto = linha.valorOrcadoCentavos ?? linha.valorPrevistoCentavos ?? 0
    const atual = mapa.get(linha.categoriaId)
    if (atual) {
      atual.previstoCentavos += previsto
      atual.finalCentavos += linha.valorRealizadoCentavos ?? 0
    } else {
      mapa.set(linha.categoriaId, {
        categoriaId: linha.categoriaId,
        nome: linha.categoriaNome,
        cor: linha.categoriaCor,
        previstoCentavos: previsto,
        finalCentavos: linha.valorRealizadoCentavos ?? 0,
      })
    }
  }
  return [...mapa.values()].sort((a, b) => b.previstoCentavos - a.previstoCentavos)
}
