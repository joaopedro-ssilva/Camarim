import { redirect } from 'next/navigation'

export const runtime = 'nodejs'

/**
 * Endereço antigo das seis perguntas do primeiro acesso.
 *
 * As perguntas viraram um modal que a casca monta por cima de qualquer tela
 * enquanto a organização não respondeu (`components/organizacao/
 * primeiras-perguntas.tsx`). Esta rota fica só para link salvo e aba antiga:
 * manda para o Início, onde o modal aparece se ainda for a hora dele.
 */
export default function PaginaDeComeco() {
  redirect('/dashboard')
}
