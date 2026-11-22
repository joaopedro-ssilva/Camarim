import { notFound } from 'next/navigation'
import { ApuracaoMensal } from '@/components/mensal/apuracao-mensal'
import {
  primeiroDiaDoMes,
  partesNoTimezone,
  ultimoDiaDoMes,
  ultimosMeses,
} from '@/lib/dates'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import { servePara } from '@/modules/categorias/schema'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDeRecorrentes from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Mensal' }

/** A mesma janela do gráfico do Início: doze meses. */
const MESES_NO_HISTORICO = 12

/**
 * Apuração mensal.
 *
 * A pergunta desta tela é a que o Início **não** responde: quanto sobrou para a
 * produtora, e não quanto sobrou das festas. A diferença entre as duas é o
 * custo que não pertence a evento nenhum — aluguel, contador, software — e
 * ignorá-la é a forma mais comum de um produtor achar que teve lucro.
 *
 * Carrega a janela inteira de doze meses UMA vez e entrega pronta (seção 9).
 * Trocar de mês depois disso é estado local: nenhuma volta ao servidor, nenhum
 * indicador de carregamento.
 */
export default async function PaginaMensal() {
  const contexto = await getContextoOrg()

  /*
   * Esconder o item da barra lateral nao esconde a tela: a URL continua
   * digitavel, e o usuario que desligou Mensal em Configuracoes a abriria
   * por um link antigo ou pelo historico. `notFound()` e nao `redirect()`
   * porque, para esta organizacao, esta rota de fato nao existe.
   *
   * Isto e simplificacao de interface, nao fronteira de seguranca: a API
   * continua respondendo. Quem desligou a tela nao e adversario — e alguem que
   * pediu menos tela.
   */
  if (!contexto.ajustes.mostrarMensal) notFound()
  const agora = partesNoTimezone(new Date(), contexto.timezone)

  const meses = ultimosMeses(MESES_NO_HISTORICO, contexto.timezone)
  const primeiroMes = meses[0] ?? { ano: agora.ano, mes: agora.mes }

  const [eventos, recorrentes, categorias, pagamentos] = await Promise.all([
    servicoDeEventos.paraAgregacao(
      primeiroDiaDoMes(primeiroMes.ano, primeiroMes.mes),
      ultimoDiaDoMes(agora.ano, agora.mes),
    ),
    servicoDeRecorrentes.listar({ incluirInativos: true }),
    servicoDeCategorias.listar({ natureza: 'custo' }),
    servicoDeRecorrentes.listarPagamentos(),
  ])

  // Só as categorias que servem ao custo fixo ("Fixo" ou "Evento e fixo").
  // Sem nenhuma marcada, oferece todas: formulário sem opção não serve a ninguém.
  const paraFixo = categorias.filter((categoria) => servePara(categoria.uso, 'fixo'))

  return (
    <ApuracaoMensal
      eventos={eventos}
      recorrentesIniciais={recorrentes}
      pagamentosIniciais={pagamentos}
      categorias={paraFixo.length > 0 ? paraFixo : categorias}
      meses={meses}
      mesCorrente={{ ano: agora.ano, mes: agora.mes }}
      timezone={contexto.timezone}
      podeEditar={podeExecutar(contexto, 'editar_dados')}
    />
  )
}
