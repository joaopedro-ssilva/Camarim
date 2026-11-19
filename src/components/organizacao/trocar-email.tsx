'use client'

import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { useAvisos } from '@/components/ui/avisos'
import { useEmailDisponivel } from '@/components/providers/email'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'

/**
 * Trocar o próprio e-mail, que é o login (`changeEmail` do Better Auth).
 *
 * Nada muda na hora: o endereço ATUAL recebe um link para aprovar, e depois o
 * NOVO recebe outro para confirmar (lib/auth.ts). Por isso a tela diz "enviamos"
 * e não "trocado". Sem envio de e-mail no ambiente, abre o "Em breve".
 *
 * Se o endereço novo já for de outra conta, o Better Auth responde igual — de
 * propósito, para a tela não revelar quem tem conta aqui — e o link não chega.
 */
export function TrocarEmail({ emailAtual }: { emailAtual: string }) {
  const avisos = useAvisos()
  const emailDisponivel = useEmailDisponivel()
  const [aberto, setAberto] = useState(false)
  const [emBreve, setEmBreve] = useState(false)
  const [novo, setNovo] = useState('')
  const [erro, setErro] = useState<string>()
  const [enviando, setEnviando] = useState(false)

  async function enviar() {
    const limpo = novo.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo)) {
      setErro('escreva um e-mail válido')
      return
    }
    if (limpo === emailAtual.toLowerCase()) {
      setErro('esse já é o seu e-mail')
      return
    }
    setEnviando(true)
    const { error } = await authClient.changeEmail({ newEmail: limpo, callbackURL: '/configuracoes' })
    setEnviando(false)
    if (error) {
      setErro(mensagemDeAuth(error, 'não consegui pedir a troca; tente de novo em instantes'))
      return
    }
    setAberto(false)
    setNovo('')
    avisos.avisar({
      tipo: 'neutro',
      titulo: 'Falta aprovar',
      detalhe: `Mandamos um link para ${emailAtual}. Depois de aprovar, confirme no endereço novo.`,
    })
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (emailDisponivel ? setAberto(true) : setEmBreve(true))}
        className="alvo-de-toque text-xs font-semibold text-acento hover:underline"
      >
        Trocar e-mail
      </button>
      <Modal
        aberto={aberto}
        aoFechar={setAberto}
        titulo="Trocar e-mail"
        descricao="É o seu login. Ele só muda depois de você aprovar no e-mail atual e confirmar no novo."
        largura="estreito"
        rodape={
          <>
            <Botao variante="fantasma" onClick={() => setAberto(false)}>
              Cancelar
            </Botao>
            <Botao variante="primario" carregando={enviando} onClick={() => void enviar()}>
              Enviar link
            </Botao>
          </>
        }
      >
        <Campo rotulo="E-mail novo" erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              type="email"
              autoComplete="email"
              autoFocus
              value={novo}
              onChange={(evento) => {
                setNovo(evento.target.value)
                setErro(undefined)
              }}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter') void enviar()
              }}
              placeholder="nome@produtora.com.br"
            />
          )}
        </Campo>
      </Modal>
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Trocar o e-mail da conta"
        detalhe="Quando estiver no ar, você aprova a troca no e-mail atual e confirma no novo, e o login passa a ser o endereço novo."
      />
    </>
  )
}
