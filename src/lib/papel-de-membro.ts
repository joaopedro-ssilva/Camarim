/**
 * Troca o papel de um membro pelo PRÓPRIO Better Auth, e não por um UPDATE na
 * tabela `member`: o plugin confere de novo se quem pede pode (o dono), recusa
 * rebaixar o último dono, e dispara `afterUpdateMemberRole`, que escreve a troca
 * no registro de atividade (lib/auth.ts). Um UPDATE direto pularia as três.
 */
import { headers } from 'next/headers'
import { auth } from './auth'
import { semPermissao } from './erros'

export async function trocarPapelDoMembro(
  membroId: string,
  papel: 'owner' | 'admin' | 'member',
): Promise<void> {
  try {
    await auth.api.updateMemberRole({
      headers: await headers(),
      body: { memberId: membroId, role: papel },
    })
  } catch (erro) {
    console.error('o Better Auth recusou a troca de papel', erro)
    throw semPermissao('mudar o papel deste membro')
  }
}
