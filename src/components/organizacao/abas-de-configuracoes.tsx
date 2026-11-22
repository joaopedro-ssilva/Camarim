'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Abas } from '@/components/ui/abas'

export interface SecaoDeConfiguracoes {
  valor: string
  rotulo: string
  conteudo: ReactNode
}

/**
 * Configurações por assunto. A tela juntava organização, equipe, conta, segurança
 * e legal numa rolagem só, e quem vinha trocar a senha atravessava tudo.
 *
 * Aba é estado local, como no evento. A única entrada pela URL é a âncora que o
 * menu do usuário já usava (`/configuracoes#membros`): ela abre a aba da equipe.
 */
export function AbasDeConfiguracoes({ secoes }: { secoes: SecaoDeConfiguracoes[] }) {
  const [ativa, setAtiva] = useState(secoes[0]?.valor ?? '')

  useEffect(() => {
    const abrirPelaAncora = () => {
      if (window.location.hash === '#membros') setAtiva('equipe')
    }
    abrirPelaAncora()
    window.addEventListener('hashchange', abrirPelaAncora)
    return () => window.removeEventListener('hashchange', abrirPelaAncora)
  }, [])

  // No evento, a grade cola na barra de abas. Aqui são painéis soltos: precisam de respiro.
  const comRespiro = secoes.map((secao) => ({
    ...secao,
    conteudo: <div className="pt-5">{secao.conteudo}</div>,
  }))
  return <Abas abas={comRespiro} ativa={ativa} aoMudar={setAtiva} />
}
