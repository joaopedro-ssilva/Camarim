import { responder } from '@/lib/api'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'

/**
 * Os ajustes de tela da organização.
 *
 * `encerrarOnboarding` no corpo: as perguntas iniciais usam a MESMA rota, para
 * gravar ajuste e carimbar a data numa transação só. Sem isso, um erro entre as
 * duas gravações deixaria a organização configurada e com o convite de volta na
 * tela.
 */
export async function PUT(requisicao: Request) {
  return responder(async () => {
    const corpo = (await requisicao.json()) as Record<string, unknown>
    const { encerrarOnboarding, ...ajustes } = corpo
    return servico.salvarAjustes(ajustes as never, {
      encerrarOnboarding: encerrarOnboarding === true,
    })
  })
}

/** Pular as perguntas iniciais: carimba a data e não toca em ajuste nenhum. */
export async function POST() {
  return responder(async () => {
    await servico.pularOnboarding()
    return { pulado: true }
  })
}
