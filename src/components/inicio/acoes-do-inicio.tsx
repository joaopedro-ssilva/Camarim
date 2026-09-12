'use client'

import { useRouter } from 'next/navigation'
import { Botao } from '@/components/ui/botao'
import { useAtalho } from '@/components/ui/atalho'

/**
 * Ações do cabeçalho do início.
 *
 * "Criar evento" leva a tecla N acoplada. A legenda fica DENTRO do botão: quem
 * usa o sistema todo dia aprende o teclado sem procurar documentação, e quem
 * usa uma vez por mês simplesmente clica. Nenhum dos dois é penalizado.
 *
 * O atalho leva para /eventos com o formulário aberto em vez de abrir o modal
 * aqui: criar evento pertence à tela de eventos, e duplicar o anterior — que é
 * o caminho real na maioria das vezes — só existe lá.
 */
export function AcoesDoInicio({ podeEditar }: { podeEditar: boolean }) {
  const router = useRouter()

  useAtalho('n', () => router.push('/eventos?novo=1'), {
    descricao: 'Criar evento',
    ativo: podeEditar,
  })

  if (!podeEditar) return null

  return (
    <Botao variante="primario" tecla="N" onClick={() => router.push('/eventos?novo=1')}>
      Criar evento
    </Botao>
  )
}
