import { notFound } from 'next/navigation'
import { TelaDeContas } from '@/components/contas/tela-de-contas'
import { hojeISO } from '@/lib/dates'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import * as servicoDeRecorrentes from '@/modules/recorrentes/service/recorrente.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Contas' }

/**
 * Contas a pagar e a receber da organização inteira.
 *
 * A aba dentro do evento continua existindo e continua sendo o lugar certo
 * quando a pergunta é "quanto falta pagar DESTA festa". Esta tela responde a
 * outra, que nenhuma tela respondia: "o que eu tenho que pagar esta semana",
 * atravessando todas as festas, e o que está para entrar.
 *
 * Carrega as filas UMA vez e entrega prontas como `initialData` (seção 9). Lado,
 * prazo, festa e categoria são estado local — não viram rota, não voltam ao
 * servidor, não mostram indicador de carregamento.
 */
export default async function PaginaDeContasAPagar() {
  const contexto = await getContextoOrg()

  /*
   * Esconder o item da barra lateral nao esconde a tela: a URL continua
   * digitavel, e quem desligou Contas a pagar em Configuracoes a abriria por um
   * link antigo ou pelo historico. `notFound()` e nao `redirect()` porque,
   * para esta organizacao, esta rota de fato nao existe.
   *
   * Isto e simplificacao de interface, nao fronteira de seguranca: a API
   * continua respondendo. Quem desligou a tela nao e adversario — e alguem
   * que pediu menos tela.
   */
  if (!contexto.ajustes.mostrarContasAPagar) notFound()

  /*
   * Quem desligou o Mensal não tem onde cuidar de custo fixo: cobrar aluguel aqui
   * seria mostrar uma conta que a pessoa não consegue corrigir nem encerrar.
   */
  const [pendencias, fixas, aReceber] = await Promise.all([
    servicoDeCustos.listarPendencias(),
    contexto.ajustes.mostrarMensal ? servicoDeRecorrentes.contasEmAberto() : Promise.resolve([]),
    servicoDeReceitas.listarAReceber(),
  ])

  return (
    <TelaDeContas
      pendencias={pendencias}
      fixas={fixas}
      aReceber={aReceber}
      hoje={hojeISO(contexto.timezone)}
      podeEditar={podeExecutar(contexto, 'editar_evento')}
      podePagarFixos={podeExecutar(contexto, 'editar_dados')}
    />
  )
}
