'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState, type FormEvent } from 'react'
import { CartaoDeEntrada, Destaque } from '@/components/layout/cartao-de-entrada'
import { useEmailDisponivel } from '@/components/providers/email'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { mensagemDeAuth, signUp } from '@/lib/auth-client'
import { VERSAO_DOS_TERMOS } from '@/lib/termos'

/**
 * Cadastro.
 *
 * O aceite dos termos é obrigatório e registrado com data e versão (seção 5,
 * LGPD). A caixa nasce desmarcada de propósito: aceite pré-marcado não é
 * aceite. A gravação acontece no servidor, em `lib/auth.ts` — o cliente não
 * decide a data do aceite.
 */
export default function PaginaDeCadastro() {
  // useSearchParams exige fronteira de Suspense; a mesma forma da tela de entrada.
  return (
    <Suspense fallback={null}>
      <FormularioDeCadastro />
    </Suspense>
  )
}

function FormularioDeCadastro() {
  const router = useRouter()
  const busca = useSearchParams()
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [aceitou, setAceitou] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  /*
   * Sem envio de e-mail a conta nasce sem confirmação e não entra nunca
   * (requireEmailVerification). O aviso abre junto com a tela, antes de a
   * pessoa preencher tudo à toa, e volta se ela tentar enviar mesmo assim.
   */
  const emailDisponivel = useEmailDisponivel()
  const [emBreve, setEmBreve] = useState(!emailDisponivel)

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    if (!emailDisponivel) {
      setEmBreve(true)
      return
    }

    if (!aceitou) {
      setErro('é preciso aceitar os termos e a política de privacidade')
      return
    }
    if (senha.length < 8) {
      setErro('a senha precisa ter pelo menos 8 caracteres')
      return
    }

    setEnviando(true)
    const resposta = await signUp.email({ name: nome, email, password: senha })

    if (resposta.error) {
      setErro(mensagemDeAuth(resposta.error.code, 'não consegui criar a conta; tente de novo'))
      setEnviando(false)
      return
    }

    // O convite viaja junto para a entrada, e de lá de volta para si mesmo.
    const convite = busca.get('convite')
    router.push(
      convite ? `/entrar?cadastrado=1&convite=${convite}` : '/entrar?cadastrado=1',
    )
  }

  return (
    <CartaoDeEntrada
      titulo={
        <>
          Uma conta para a sua <Destaque>produtora.</Destaque>
        </>
      }
      apoio="Leva um minuto. Depois você monta a organização."
    >
      <form onSubmit={enviar} className="flex flex-col gap-5">

        <Campo rotulo="Seu nome">
          {(props) => (
            <Entrada
              {...props}
              autoComplete="name"
              required
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
            />
          )}
        </Campo>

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

        <Campo rotulo="Senha" ajuda="Mínimo de 8 caracteres.">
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

        <label className="flex items-start gap-2 text-sm leading-snug text-tinta2">
          <input
            type="checkbox"
            checked={aceitou}
            onChange={(evento) => setAceitou(evento.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--acento)]"
          />
          <span>
            Li e aceito os{' '}
            <Link href="/termos" className="text-acento underline-offset-2 hover:underline">
              termos de uso
            </Link>{' '}
            e a{' '}
            <Link href="/privacidade" className="text-acento underline-offset-2 hover:underline">
              política de privacidade
            </Link>{' '}
            <span className="text-tinta3">({VERSAO_DOS_TERMOS})</span>
          </span>
        </label>

        {erro ? (
          <p role="alert" className="text-sm text-critico first-letter:uppercase">
            {erro}
          </p>
        ) : null}

        <Botao type="submit" variante="primario" carregando={enviando} className="w-full">
          Criar conta
        </Botao>

        <p className="text-sm text-tinta2">
          Já tem conta?{' '}
          <Link href="/entrar" className="font-semibold text-acento underline-offset-2 hover:underline">
            Entrar
          </Link>
        </p>
      </form>
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Criar conta pelo site"
        detalhe="Se alguém já te passou um acesso, entre com o e-mail e a senha que recebeu."
        saida={{ rotulo: 'Ir para entrar', href: '/entrar' }}
      />
    </CartaoDeEntrada>
  )
}
