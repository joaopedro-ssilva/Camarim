'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState, type FormEvent } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { mensagemDeAuth, signIn } from '@/lib/auth-client'

export default function PaginaDeEntrada() {
  return (
    <Suspense fallback={null}>
      <FormularioDeEntrada />
    </Suspense>
  )
}

function FormularioDeEntrada() {
  const router = useRouter()
  const busca = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const recemCadastrado = busca.get('cadastrado') === '1'

  /*
   * Quem chegou por um convite volta para ele depois de entrar.
   * Sem isto, a pessoa entra, cai no dashboard da organização errada (ou em
   * nenhuma) e o convite fica pendente para sempre — o e-mail já foi lido e
   * ninguém volta atrás para clicar de novo.
   */
  const convite = busca.get('convite')
  const destino = convite ? `/convite/${convite}` : '/dashboard'

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)

    const resposta = await signIn.email({ email, password: senha })

    if (resposta.error) {
      setErro(mensagemDeAuth(resposta.error.code, 'não consegui entrar; tente de novo'))
      setEnviando(false)
      return
    }

    // `refresh` antes do push: o layout do app é Server Component e precisa
    // reler a sessão, senão a primeira navegação ainda acha que não há ninguém.
    router.refresh()
    router.push(destino)
  }

  return (
    <form onSubmit={enviar} className="vidro flex flex-col gap-5 rounded-[var(--raio-grande)] p-7">
      <div>
        <h1 className="display text-2xl font-bold text-tinta-forte">Entrar</h1>
        <p className="mt-1 text-sm text-tinta3">Bem-vindo de volta.</p>
      </div>

      {recemCadastrado ? (
        <p className="rounded-[var(--raio)] border border-acento-borda bg-acento-suave px-3.5 py-2.5 text-sm text-tinta">
          Conta criada. Confirme o e-mail que enviamos e entre por aqui.
        </p>
      ) : null}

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

      <Campo rotulo="Senha">
        {(props) => (
          <Entrada
            {...props}
            type="password"
            autoComplete="current-password"
            required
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
        Entrar
      </Botao>

      <div className="flex items-center justify-between text-sm">
        <Link href="/recuperar-senha" className="text-tinta3 underline-offset-2 hover:underline">
          Esqueci a senha
        </Link>
        <Link href="/cadastrar" className="font-semibold text-acento underline-offset-2 hover:underline">
          Criar conta
        </Link>
      </div>
    </form>
  )
}
