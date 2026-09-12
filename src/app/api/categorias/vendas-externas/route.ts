import { responder } from '@/lib/api'
import * as servico from '@/modules/categorias/service/categoria.service'

export const runtime = 'nodejs'

/**
 * A categoria onde as vendas externas são lançadas, criando-a se ainda não
 * existir.
 *
 * ## Por que POST e não GET
 *
 * Ela ESCREVE na primeira chamada. Um GET que cria registro mente sobre o
 * método: qualquer coisa que faça prefetch — o próprio navegador, um crawler,
 * um proxy — passaria a criar a categoria sem ninguém ter aberto a aba.
 *
 * É idempotente, então repetir não duplica: a unicidade real está no índice
 * `categoria_org_nome_natureza_idx`.
 */
export function POST() {
  return responder(() => servico.garantirCategoriaDeVendaExterna())
}
