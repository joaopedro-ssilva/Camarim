'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState, type FormEvent } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { mensagemDeAuth, resetPassword } from '@/lib/auth-client'

export default function PaginaDeRedefinicao() {
  return (
    <Suspense fallback={null}>
      <FormularioDeRedefinicao />
    </Suspense>
  )
}

function FormularioDeRedefinicao() {
  const router = useRouter()
  const busca = useSearchParams()
  const token = busca.get('token')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)

    if (!token) {
      setErro('este link não é válido; peça outro na tela de recuperação')
      return
    }
    if (senha.length < 8) {
      setErro('a senha precisa ter pelo menos 8 caracteres')
      return
    }

    setEnviando(true)
    const resposta = await resetPassword({ newPassword: senha, token })

    if (resposta.error) {
      setErro(mensagemDeAuth(resposta.error.code, 'não consegui redefinir; peça um link novo'))
      setEnviando(false)
      return
    }

    router.push('/entrar')
  }

  return (
    <form onSubmit={enviar} className="vidro flex flex-col gap-5 rounded-[var(--raio-grande)] p-7">
      <div>
        <h1 className="display text-2xl font-bold text-tinta-forte">Nova senha</h1>
        <p className="mt-1 text-sm text-tinta3">Escolha uma senha que você lembre.</p>
      </div>

      <Campo rotulo="Nova senha" ajuda="mínimo de 8 caracteres">
        {(props) => (
          <Entrada
            {...props}
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
          />
        )}
      </Campo>

      {erro ? (
        <p role="alert" className="text-sm text-critico first-letter:uppercase">
          {erro}
        </p>
      ) : null}

      <Botao type="submit" variante="primario" carregando={enviando} className="w-full">
        Salvar senha
      </Botao>

      <Link
        href="/recuperar-senha"
        className="text-sm text-tinta3 underline-offset-2 hover:underline"
      >
        pedir outro link
      </Link>
    </form>
  )
}
