'use client'

import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { ModalDeConfirmacao } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { criar, mensagemDoErro } from '@/lib/http'

/**
 * "Sair da organização", para quem não é dono (o servidor recusa de novo:
 * lib/sair-da-organizacao.ts). Confirma antes porque não tem desfazer — voltar
 * depende de um convite novo do dono.
 *
 * Depois de sair, a navegação é DURA, para o Início: a casca inteira é desenhada
 * a partir da organização da sessão, e a próxima é escolhida no servidor (outra
 * organização da pessoa, ou a tela de criar uma).
 */
export function SairDaOrganizacao({ nomeDaOrganizacao }: { nomeDaOrganizacao: string }) {
  const avisos = useAvisos()
  const [confirmando, setConfirmando] = useState(false)
  const [saindo, setSaindo] = useState(false)

  async function sair() {
    setSaindo(true)
    try {
      await criar('/api/equipe/sair', {})
      window.location.assign('/dashboard')
    } catch (erro) {
      setSaindo(false)
      setConfirmando(false)
      avisos.falhou('não consegui sair da organização', mensagemDoErro(erro))
    }
  }

  return (
    <>
      <Botao variante="fantasma" tamanho="sm" onClick={() => setConfirmando(true)}>
        Sair da organização
      </Botao>
      <ModalDeConfirmacao
        aberto={confirmando}
        aoFechar={setConfirmando}
        titulo={`Sair da ${nomeDaOrganizacao}?`}
        descricao="Você perde o acesso aos eventos, valores e cadastros dela. O que você lançou continua lá, com o seu nome no registro. Para voltar, o dono precisa convidar você de novo."
        textoConfirmar="Sair da organização"
        aoConfirmar={() => void sair()}
        carregando={saindo}
      />
    </>
  )
}
