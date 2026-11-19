'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Botao } from '@/components/ui/botao'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { authClient, signOut } from '@/lib/auth-client'

/**
 * Aceite da versão nova dos termos e da política, por cima de qualquer tela,
 * para quem aceitou uma versão anterior. Montado pela casca, no molde das
 * primeiras perguntas: sem X, sem Esc, sem clique fora.
 *
 * Existe porque os próprios termos prometem pedir o aceite quando o texto muda
 * de forma relevante — e porque a primeira versão aceita (2026-09-10) era o
 * esqueleto sem texto. Aceitar sem ter o que ler não vale como aceite.
 *
 * Quem não aceita tem a saída de verdade: sair da conta. Continuar usando sem
 * aceitar não é opção, e fingir que é seria pior.
 *
 * Grava pelo /update-user do Better Auth, que renova a sessão em cache — sem
 * isso, o modal voltaria na próxima tela por até 5 minutos. Versão e data são
 * carimbadas no servidor (`lib/auth.ts`), não aqui.
 */
export function AceiteDosTermos({ jaAceitouAntes }: { jaAceitouAntes: boolean }) {
  const avisos = useAvisos()
  const router = useRouter()
  const [enviando, setEnviando] = useState<'aceitar' | 'sair' | null>(null)
  const [fechado, setFechado] = useState(false)

  async function aceitar() {
    setEnviando('aceitar')
    const { error } = await authClient.$fetch('/update-user', {
      method: 'POST',
      body: { termosVersao: 'aceito' },
    })
    setEnviando(null)
    if (error) {
      avisos.falhou('não consegui registrar o aceite', 'tente de novo em instantes')
      return
    }
    setFechado(true)
    router.refresh()
  }

  async function sair() {
    setEnviando('sair')
    await signOut()
    window.location.assign('/entrar')
  }

  const link = 'text-acento underline-offset-2 hover:underline'

  return (
    <Modal
      aberto={!fechado}
      obrigatorio
      aoFechar={() => undefined}
      titulo={jaAceitouAntes ? 'Os termos foram atualizados' : 'Termos de uso e privacidade'}
      descricao="Para continuar usando o sistema, leia e aceite a versão atual."
      rodape={
        <>
          <Botao
            variante="fantasma"
            carregando={enviando === 'sair'}
            disabled={enviando !== null}
            onClick={() => void sair()}
          >
            Sair da conta
          </Botao>
          <Botao
            variante="primario"
            carregando={enviando === 'aceitar'}
            disabled={enviando !== null}
            onClick={() => void aceitar()}
          >
            Li e aceito
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-tinta2">
        <p>
          Escrevemos os{' '}
          <Link href="/termos" target="_blank" className={link}>
            termos de uso
          </Link>{' '}
          e a{' '}
          <Link href="/privacidade" target="_blank" className={link}>
            política de privacidade
          </Link>{' '}
          por extenso. O principal:
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-tinta3">
          <li>os dados da sua produtora são dela, e nós só os guardamos para o sistema funcionar;</li>
          <li>
            quem cadastra DJ, equipe, fornecedor ou comprador responde por esses dados — não
            cadastre documento nem dado sensível;
          </li>
          <li>não vendemos dados, não temos anúncio nem rastreamento;</li>
          <li>você pode pedir para ver, levar ou apagar os seus dados.</li>
        </ul>
        <p className="text-tinta3">Os dois abrem numa aba nova; esta tela espera você voltar.</p>
      </div>
    </Modal>
  )
}
