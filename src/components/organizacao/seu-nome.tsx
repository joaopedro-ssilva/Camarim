'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Painel } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { useAvisos } from '@/components/ui/avisos'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'
import { NOME_MAXIMO, validarNomeDaPessoa } from '@/lib/nome-da-pessoa'
import { chaves } from '@/lib/query'
import { TrocarEmail } from './trocar-email'

/**
 * O próprio nome, em Configurações, ao lado da senha.
 *
 * Existe porque o nome nasce de quem cadastrou a conta — muitas vezes outra
 * pessoa, que escreveu "Dani" ou o nome da produtora —, e ele aparece para a
 * equipe inteira: na barra lateral, na lista de membros e no registro de
 * atividade. Até aqui não havia como trocar.
 *
 * Grava pelo `/update-user` do próprio Better Auth, que também renova a sessão
 * em cache (o nome da barra lateral vem dela). A regra do nome é a mesma no
 * servidor (`lib/auth.ts`), então a tela só avisa antes.
 *
 * O e-mail é o login e se troca à parte (`trocar-email.tsx`), com aprovação no
 * endereço atual e confirmação no novo.
 */
export function SeuNome({ nomeAtual, email }: { nomeAtual: string; email: string }) {
  const avisos = useAvisos()
  const router = useRouter()
  const clienteDeQuery = useQueryClient()
  const [nome, setNome] = useState(nomeAtual)
  const [salvo, setSalvo] = useState(nomeAtual)
  const [erro, setErro] = useState<string>()
  const [enviando, setEnviando] = useState(false)

  const limpo = nome.replace(/\s+/g, ' ').trim()
  const mudou = limpo !== salvo

  async function enviar() {
    const validado = validarNomeDaPessoa(nome)
    if (!validado.ok) {
      setErro(validado.erro)
      return
    }
    setEnviando(true)
    const { error } = await authClient.updateUser({ name: validado.nome })
    setEnviando(false)

    if (error) {
      avisos.falhou('não consegui trocar o nome', mensagemDeAuth(error, 'tente de novo em instantes'))
      return
    }

    setNome(validado.nome)
    setSalvo(validado.nome)
    // A barra lateral lê o nome no servidor; a equipe, do cache desta tela.
    router.refresh()
    void clienteDeQuery.invalidateQueries({ queryKey: chaves.membros(), exact: true })
    avisos.avisar({ tipo: 'neutro', titulo: 'Nome alterado', detalhe: 'A equipe já vê o nome novo.' })
  }

  return (
    <Painel titulo="Seu nome" apoio="Como a equipe vê você, em todas as organizações em que você entra.">
      <form
        className="flex flex-col gap-5 px-6 pb-6"
        onSubmit={(evento) => {
          evento.preventDefault()
          void enviar()
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo rotulo="Nome" erro={erro}>
            {(props) => (
              <Entrada
                {...props}
                autoComplete="name"
                maxLength={NOME_MAXIMO + 20}
                value={nome}
                onChange={(evento) => {
                  setNome(evento.target.value)
                  setErro(undefined)
                }}
              />
            )}
          </Campo>
          <div className="flex flex-col gap-1.5">
            <Campo rotulo="E-mail" ajuda="É o seu login.">
              {(props) => <Entrada {...props} type="email" value={email} readOnly disabled />}
            </Campo>
            <span>
              <TrocarEmail emailAtual={email} />
            </span>
          </div>
        </div>
        <div className="flex justify-end">
          <Botao type="submit" variante="primario" carregando={enviando} disabled={!mudou}>
            Salvar nome
          </Botao>
        </div>
      </form>
    </Painel>
  )
}
