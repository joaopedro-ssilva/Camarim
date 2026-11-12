'use client'

import { useState } from 'react'
import { Painel } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Interruptor } from '@/components/ui/interruptor'
import { useAvisos } from '@/components/ui/avisos'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'

/** Os mesmos limites do Better Auth (`lib/auth.ts`): a tela avisa antes do servidor recusar. */
const MINIMO = 8
const MAXIMO = 128

type CampoDaSenha = 'atual' | 'nova' | 'confirmacao'

/**
 * Trocar a própria senha, em Configurações.
 *
 * Existe porque conta de cliente nasce com senha escolhida por outra pessoa
 * (quem cadastrou a produtora), e até aqui a única troca possível era o
 * "Esqueci a senha" — que depende de e-mail chegando. Trocar aqui pede só a
 * senha atual, pelo endpoint do próprio Better Auth (`changePassword`); a
 * aplicação não toca em hash nenhum.
 *
 * "Sair dos outros aparelhos" nasce LIGADO: o motivo mais comum para trocar a
 * senha é que outra pessoa a conhecia, e trocar sem derrubar a sessão dela
 * não resolve nada. Este aparelho continua conectado.
 *
 * Mora em `organizacao/` porque é peça da tela de Configurações, mas a senha é
 * da PESSOA: vale para todas as organizações em que ela entra.
 */
export function AlterarSenha() {
  const avisos = useAvisos()
  const [valores, setValores] = useState<Record<CampoDaSenha, string>>({
    atual: '',
    nova: '',
    confirmacao: '',
  })
  const [erros, setErros] = useState<Partial<Record<CampoDaSenha, string>>>({})
  const [sairDosOutros, setSairDosOutros] = useState(true)
  const [enviando, setEnviando] = useState(false)

  function mudar(campo: CampoDaSenha, valor: string) {
    setValores((atuais) => ({ ...atuais, [campo]: valor }))
    setErros((atuais) => ({ ...atuais, [campo]: undefined }))
  }

  function validar(): Partial<Record<CampoDaSenha, string>> {
    const encontrados: Partial<Record<CampoDaSenha, string>> = {}
    if (!valores.atual) encontrados.atual = 'digite a senha que você usa hoje'
    if (valores.nova.length < MINIMO) encontrados.nova = `a senha nova precisa ter pelo menos ${MINIMO} caracteres`
    else if (valores.nova.length > MAXIMO) encontrados.nova = `a senha nova pode ter no máximo ${MAXIMO} caracteres`
    else if (valores.nova === valores.atual) encontrados.nova = 'a senha nova é igual à atual'
    if (!encontrados.nova && valores.confirmacao !== valores.nova) {
      encontrados.confirmacao = 'as duas senhas novas não conferem'
    }
    return encontrados
  }

  async function enviar() {
    const encontrados = validar()
    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados)
      return
    }
    setEnviando(true)
    const { error } = await authClient.changePassword({
      currentPassword: valores.atual,
      newPassword: valores.nova,
      revokeOtherSessions: sairDosOutros,
    })
    setEnviando(false)

    if (error) {
      // Senha atual errada é erro DO CAMPO, não aviso solto: é ali que se corrige.
      if (error.code === 'INVALID_PASSWORD') {
        setErros({ atual: 'a senha atual não confere' })
        return
      }
      avisos.falhou('não consegui trocar a senha', mensagemDeAuth(error.code, 'tente de novo em instantes'))
      return
    }

    setValores({ atual: '', nova: '', confirmacao: '' })
    avisos.avisar({
      tipo: 'neutro',
      titulo: 'Senha alterada',
      detalhe: sairDosOutros
        ? 'Os outros aparelhos foram desconectados. Este continua conectado.'
        : 'Vale a partir do próximo login.',
    })
  }

  return (
    <Painel titulo="Senha" apoio="Vale para a sua conta, em todas as organizações em que você entra.">
      <form
        className="flex flex-col gap-5 px-6 pb-6"
        onSubmit={(evento) => {
          evento.preventDefault()
          void enviar()
        }}
      >
        <Campo rotulo="Senha atual" erro={erros.atual}>
          {(props) => (
            <Entrada
              {...props}
              type="password"
              autoComplete="current-password"
              value={valores.atual}
              onChange={(evento) => mudar('atual', evento.target.value)}
            />
          )}
        </Campo>
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo rotulo="Senha nova" erro={erros.nova} ajuda={`Pelo menos ${MINIMO} caracteres.`}>
            {(props) => (
              <Entrada
                {...props}
                type="password"
                autoComplete="new-password"
                value={valores.nova}
                onChange={(evento) => mudar('nova', evento.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="Repita a senha nova" erro={erros.confirmacao}>
            {(props) => (
              <Entrada
                {...props}
                type="password"
                autoComplete="new-password"
                value={valores.confirmacao}
                onChange={(evento) => mudar('confirmacao', evento.target.value)}
              />
            )}
          </Campo>
        </div>

        <label className="flex items-center justify-between gap-4 rounded-[var(--raio)] border border-linha px-4 py-3">
          <span>
            <span className="block text-sm font-semibold text-tinta-forte">Sair dos outros aparelhos</span>
            <span className="block text-xs text-tinta3">
              Desconecta quem estiver entrando com a senha antiga. Este aparelho continua conectado.
            </span>
          </span>
          <Interruptor ligado={sairDosOutros} aoMudar={setSairDosOutros} rotulo="Sair dos outros aparelhos" />
        </label>

        <div className="flex justify-end">
          <Botao type="submit" variante="primario" carregando={enviando}>
            Trocar senha
          </Botao>
        </div>
      </form>
    </Painel>
  )
}
