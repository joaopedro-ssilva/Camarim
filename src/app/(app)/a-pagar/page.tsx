import { notFound } from 'next/navigation'
import { FilaDePagamento } from '@/components/contas/fila-de-pagamento'
import { hojeISO } from '@/lib/dates'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Contas a pagar' }

/**
 * Contas a pagar da organização inteira.
 *
 * A aba dentro do evento continua existindo e continua sendo o lugar certo
 * quando a pergunta é "quanto falta pagar DESTA festa". Esta tela responde a
 * outra, que nenhuma tela respondia: "o que eu tenho que pagar esta semana",
 * atravessando todas as festas.
 *
 * Carrega a fila UMA vez e entrega pronta como `initialData` (seção 9). Prazo,
 * festa e categoria são filtros de estado local — não viram rota, não voltam ao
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

  const contas = await servicoDeCustos.listarPendencias()

  return (
    <FilaDePagamento
      inicial={contas}
      hoje={hojeISO(contexto.timezone)}
      podeEditar={podeExecutar(contexto.papel, 'editar_dados')}
    />
  )
}
