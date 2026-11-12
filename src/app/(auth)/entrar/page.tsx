'use client'

import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useState, type FormEvent } from 'react'
import { CampoDaEntrada, CartaoDeEntrada, Destaque } from '@/components/layout/cartao-de-entrada'
import { useEmailDisponivel } from '@/components/providers/email'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { Botao } from '@/components/ui/botao'
import {
  IconeCadeado,
  IconeEnvelope,
  IconeOlho,
  IconeOlhoFechado,
  IconeSetaDireita,
} from '@/components/ui/icones'
import { mensagemDeAuth, signIn } from '@/lib/auth-client'
import { NOME_DO_PRODUTO } from '@/lib/marca'

export default function PaginaDeEntrada() {
  return (
    <Suspense fallback={null}>
      <FormularioDeEntrada />
    </Suspense>
  )
}

/**
 * Entrar (design system, tela Entrar).
 *
 * "Manter conectado" é de verdade: vai como `rememberMe` ao Better Auth. Sem
 * ele, a sessão morre ao fechar o navegador — o certo num computador de casa
 * noturna que a equipe inteira usa.
 */
function FormularioDeEntrada() {
  const router = useRouter()
  const busca = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [senhaVisivel, setSenhaVisivel] = useState(false)
  const [manterConectado, setManterConectado] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const emailDisponivel = useEmailDisponivel()
  const [emBreve, setEmBreve] = useState(false)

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

    const resposta = await signIn.email({ email, password: senha, rememberMe: manterConectado })

    if (resposta.error) {
      setEnviando(false)
      /*
       * "Confirme seu e-mail; reenviamos o link" seria mentira sem envio de
       * e-mail: o link não sai. A conta só entra depois de confirmada, então
       * aqui o certo é dizer que a confirmação ainda não está no ar.
       */
      if (resposta.error.code === 'EMAIL_NOT_VERIFIED' && !emailDisponivel) {
        setEmBreve(true)
        return
      }
      setErro(mensagemDeAuth(resposta.error.code, 'não consegui entrar; tente de novo'))
      return
    }

    // `refresh` antes do push: o layout do app é Server Component e precisa
    // reler a sessão, senão a primeira navegação ainda acha que não há ninguém.
    router.refresh()
    router.push(destino)
  }

  return (
    <CartaoDeEntrada
      titulo={
        <>
          Bem-vindo de volta aos <Destaque>bastidores.</Destaque>
        </>
      }
      apoio="Entre para ver o caixa da sua produtora."
    >
      <form onSubmit={enviar} className="flex flex-col gap-4.5">
        {recemCadastrado ? (
          <p className="rounded-[var(--raio)] border border-acento-borda bg-acento-suave px-3.5 py-2.5 text-sm text-tinta">
            Conta criada. Confirme o e-mail que enviamos e entre por aqui.
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <label htmlFor="entrada-email" className="rotulo">
            E-mail
          </label>
          <CampoDaEntrada
            id="entrada-email"
            icone={<IconeEnvelope />}
            type="email"
            autoComplete="email"
            placeholder="voce@produtora.com.br"
            required
            invalido={Boolean(erro)}
            value={email}
            onChange={(evento) => setEmail(evento.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="flex items-baseline justify-between">
            <label htmlFor="entrada-senha" className="rotulo">
              Senha
            </label>
            <Link href="/recuperar-senha" className="text-xs font-semibold text-acento hover:text-[var(--lima-400)]">
              Esqueci a senha
            </Link>
          </span>
          <CampoDaEntrada
            id="entrada-senha"
            icone={<IconeCadeado />}
            type={senhaVisivel ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Sua senha"
            required
            invalido={Boolean(erro)}
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            depois={
              <button
                type="button"
                onClick={() => setSenhaVisivel((atual) => !atual)}
                aria-label={senhaVisivel ? 'Esconder senha' : 'Mostrar senha'}
                aria-pressed={senhaVisivel}
                className="grid size-9.5 shrink-0 place-items-center rounded-[10px] text-tinta3 hover:bg-white/[0.05] hover:text-tinta"
              >
                {senhaVisivel ? <IconeOlhoFechado className="size-4.5" /> : <IconeOlho className="size-4.5" />}
              </button>
            }
          />
        </div>

        <label className="flex min-h-6 cursor-pointer items-center gap-2.75 text-sm text-tinta2">
          <input
            type="checkbox"
            checked={manterConectado}
            onChange={(evento) => setManterConectado(evento.target.checked)}
            className="size-4.5 accent-[var(--lima-500)]"
          />
          Manter conectado neste computador
        </label>

        {erro ? (
          <p role="alert" className="text-sm text-critico first-letter:uppercase">
            {erro}
          </p>
        ) : null}

        <Botao
          type="submit"
          variante="primario"
          carregando={enviando}
          className="mt-1 h-13 w-full rounded-[14px] text-md"
        >
          Entrar
          <IconeSetaDireita className="size-4.5" />
        </Botao>
      </form>

      <p className="flex flex-wrap items-center justify-center gap-1.5 border-t border-white/8 pt-4.5 text-sm text-tinta2">
        Ainda não usa o {NOME_DO_PRODUTO}?
        <Link href="/cadastrar" className="font-semibold text-acento hover:text-[var(--lima-400)]">
          Criar conta
        </Link>
      </p>
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Confirmar o e-mail da conta"
        detalhe="Esta conta ainda não teve o e-mail confirmado, e só entra depois disso. Fale com quem te passou o acesso."
      />
    </CartaoDeEntrada>
  )
}
