import { redirect } from 'next/navigation'
import { PrimeirasPerguntas } from '@/components/organizacao/primeiras-perguntas'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'

export const runtime = 'nodejs'
export const metadata = { title: 'Começar' }

/**
 * As seis perguntas do primeiro acesso.
 *
 * Mora dentro de `(app)` e não em `(auth)`, com a casca à vista, de propósito:
 * o que as respostas mudam é justamente a barra lateral e as abas, e sair daqui
 * vendo a barra encolher é a melhor explicação possível do que acabou de
 * acontecer.
 *
 * Quem já respondeu — ou pulou — é mandado para o Início. Volta aqui pelo elo
 * do Início, enquanto a data não estiver carimbada, ou mexe nos interruptores
 * em Configurações, que é o caminho definitivo.
 */
export default async function PaginaDeComeco() {
  const contexto = await getContextoOrg()

  if (contexto.onboardingEm !== null) redirect('/dashboard')

  /*
   * Quem não pode gerenciar cadastros não pode responder: os ajustes valem para
   * a organização inteira, e membro convidado não decide o que a equipe vê.
   * Sem isto ele veria o formulário e tomaria 403 ao salvar.
   */
  if (!podeExecutar(contexto.papel, 'gerenciar_cadastros')) redirect('/dashboard')

  return <PrimeirasPerguntas />
}
