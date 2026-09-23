'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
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

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setEnviando(true)
    await requestPasswordReset({ email, redirectTo: '/redefinir-senha' })
    setEnviado(true)
    setEnviando(false)
  }

  if (enviado) {
    return (
      <div className="vidro flex flex-col gap-4 rounded-[var(--raio-grande)] p-7">
        <h1 className="display text-2xl font-bold text-tinta-forte">Confira seu e-mail</h1>
        <p className="text-sm leading-relaxed text-tinta2">
          Se existe conta com <span className="text-tinta">{email}</span>, o link de redefinição
          já está a caminho. ele vale por uma hora.
        </p>
        <Link href="/entrar" className="text-sm text-acento underline-offset-2 hover:underline">
          Voltar para entrar
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="vidro flex flex-col gap-5 rounded-[var(--raio-grande)] p-7">
      <div>
        <h1 className="display text-2xl font-bold text-tinta-forte">Recuperar senha</h1>
        <p className="mt-1 text-sm text-tinta3">Mandamos um link para criar outra.</p>
      </div>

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
  )
}
