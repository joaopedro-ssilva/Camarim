'use client'

import { useMutation } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Botao } from '@/components/ui/botao'
import { Esqueleto } from '@/components/ui/basicos'
import { authClient, mensagemDeAuth, useSession } from '@/lib/auth-client'

/**
 * Aceitar um convite.
 *
 * O convite já vem lido do servidor; aqui só se decide o que fazer com ele.
 * Três situações, e a tela precisa acertar todas:
 *
 *  1. **Logado com o e-mail convidado** — um botão, um clique, entra.
 *  2. **Não logado** — precisa entrar ou criar conta antes; o id do convite
 *     viaja na URL e traz a pessoa de volta para cá.
 *  3. **Logado com outro e-mail** — o caso que quebrava silenciosamente: o
 *     aceite falharia com mensagem genérica. Aqui ele é detectado antes e
 *     explicado com os dois e-mails na tela.
 */
export function AceitarConvite({
  conviteId,
  email,
  organizacao,
  papel,
}: {
  conviteId: string
  /** O e-mail convidado. Vem do servidor, não da sessão. */
  email: string
  organizacao: string
  papel: string
}) {
  const router = useRouter()
  const { data: sessao, isPending } = useSession()

  const aceitar = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.organization.acceptInvitation({
        invitationId: conviteId,
      })
      if (error) throw new Error(mensagemDeAuth(error.code, 'não consegui aceitar o convite'))
    },
    onSuccess: () => {
      // `refresh` antes de navegar: o layout de (app) lê a organização da
      // sessão no servidor, e sem isso ele ainda não sabe que ela existe.
      router.refresh()
      router.push('/dashboard')
    },
  })

  const cabecalho = (
    <>
      <h1 className="display text-2xl font-bold text-tinta-forte">Convite para {organizacao}</h1>
      <p className="text-sm leading-relaxed text-tinta3">
        O convite é para <strong className="text-tinta2">{email}</strong>, como{' '}
        <strong className="text-tinta2">{papel.toLocaleLowerCase('pt-BR')}</strong>.
      </p>
    </>
  )

  if (isPending) {
    return (
      <div className="flex flex-col gap-3">
        {cabecalho}
        <Esqueleto className="mt-2 h-9 w-full" />
      </div>
    )
  }

  const logadoComo = sessao?.user.email
  const naoLogado = !logadoComo
  const emailDivergente = Boolean(logadoComo && logadoComo !== email)

  return (
    <div className="flex flex-col gap-3">
      {cabecalho}

      {naoLogado ? (
        <>
          <p className="text-sm leading-relaxed text-tinta3">
            Entre ou crie a conta com esse e-mail para aceitar. Você volta para cá depois.
          </p>
          <div className="mt-2 flex flex-col gap-2">
            <Botao variante="primario" comoFilho>
              <Link href={`/cadastrar?convite=${conviteId}`}>Criar conta</Link>
            </Botao>
            <Botao variante="secundario" comoFilho>
              <Link href={`/entrar?convite=${conviteId}`}>Já tenho conta</Link>
            </Botao>
          </div>
        </>
      ) : emailDivergente ? (
        <>
          <p role="alert" className="text-sm leading-relaxed text-atencao">
            Você está na conta {logadoComo}. Saia e entre com {email} para aceitar.
          </p>
          <Botao
            variante="secundario"
            className="mt-2"
            onClick={() =>
              void authClient.signOut().then(() => router.push(`/entrar?convite=${conviteId}`))
            }
          >
            Trocar de conta
          </Botao>
        </>
      ) : (
        <>
          {aceitar.error ? (
            <p role="alert" className="text-sm text-critico">
              {aceitar.error.message}
            </p>
          ) : null}
          <Botao
            variante="primario"
            className="mt-2"
            carregando={aceitar.isPending}
            onClick={() => aceitar.mutate()}
          >
            Aceitar e entrar
          </Botao>
        </>
      )}
    </div>
  )
}
