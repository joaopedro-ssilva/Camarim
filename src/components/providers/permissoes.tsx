'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * O que a pessoa pode fazer FORA do evento em que está mexendo — hoje, se ela
 * cadastra. Mora num contexto porque o "cadastrar novo" aparece fundo na árvore
 * (o menu de categoria da grade, a célula de pessoa, o formulário do evento),
 * e passar a permissão de mão em mão por cinco componentes envelhece mal.
 *
 * Quem decide é o servidor (`podeExecutar` em lib/papeis.ts, pela casca). Isto
 * só esconde o botão; a recusa de verdade é do service e do banco. O padrão
 * `true` vale só para componente montado fora da casca, como em teste.
 */
const ContextoDePermissoes = createContext({ podeCadastrar: true })

export function ProvedorDePermissoes({
  podeCadastrar,
  children,
}: {
  podeCadastrar: boolean
  children: ReactNode
}) {
  return (
    <ContextoDePermissoes.Provider value={{ podeCadastrar }}>{children}</ContextoDePermissoes.Provider>
  )
}

/** Mostra o "cadastrar novo" de categoria, pessoa e local? */
export function usePodeCadastrar(): boolean {
  return useContext(ContextoDePermissoes).podeCadastrar
}
