'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { CartaoDeEntrada, Destaque } from '@/components/layout/cartao-de-entrada'
import { useEmailDisponivel } from '@/components/providers/email'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { requestPasswordReset } from '@/lib/auth-client'

/**
 * Pedido de recuperação de senha.
 *
 * A resposta é a mesma exista ou não a conta. Dizer "e-mail não cadastrado"
 * entrega a lista de clientes de quem quiser sondar.
 */
export default function PaginaDeRecuperacao() {
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [enviando, setEnviando] = useState(false)
  // O link de redefinição vai por e-mail: sem envio, esta tela prometeria um link que não chega.
  const emailDisponivel = useEmailDisponivel()
  const [emBreve, setEmBreve] = useState(!emailDisponivel)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    if (!emailDisponivel) {
      setEmBreve(true)
      return
    }
    setEnviando(true)
    await requestPasswordReset({ email, redirectTo: '/redefinir-senha' })
    setEnviado(true)
    setEnviando(false)
  }

  if (enviado) {
    return (
      <CartaoDeEntrada
        titulo={
          <>
            Confira seu <Destaque>e-mail.</Destaque>
          </>
        }
        apoio={
          <>
            Se existe conta com <span className="text-tinta">{email}</span>, o link de redefinição
            já está a caminho. Ele vale por uma hora.
          </>
        }
      >
        <Link href="/entrar" className="text-sm font-semibold text-acento underline-offset-2 hover:underline">
          Voltar para entrar
        </Link>
      </CartaoDeEntrada>
    )
  }

  return (
    <CartaoDeEntrada
      titulo={
        <>
          Esqueceu a <Destaque>senha?</Destaque>
        </>
      }
      apoio="Mandamos um link para criar outra."
    >
      <form onSubmit={enviar} className="flex flex-col gap-5">

        <Campo rotulo="E-mail">
          {(props) => (
            <Entrada
              {...props}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(evento) => setEmail(evento.target.value)}
            />
          )}
        </Campo>

        <Botao type="submit" variante="primario" carregando={enviando} className="w-full">
          Enviar link
        </Botao>

        <Link href="/entrar" className="text-sm text-tinta3 underline-offset-2 hover:underline">
          Voltar para entrar
        </Link>
      </form>
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Recuperar a senha por e-mail"
        detalhe="Se você não lembra a senha, fale com quem te passou o acesso. Depois de entrar, dá para trocá-la em Configurações."
        saida={{ rotulo: 'Voltar para entrar', href: '/entrar' }}
      />
    </CartaoDeEntrada>
  )
}
