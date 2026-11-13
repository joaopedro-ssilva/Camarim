'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * O que a pessoa pode fazer FORA do evento em que está mexendo — se ela
 * cadastra —, e o que o AMBIENTE permite — se há onde guardar imagem. Mora num
 * contexto porque essas perguntas aparecem fundo na árvore (o menu de categoria
 * da grade, a célula de pessoa, o cartaz), e passar a resposta de mão em mão
 * por cinco componentes envelhece mal.
 *
 * Quem decide é o servidor (`podeExecutar` em lib/papeis.ts e
 * `armazenamentoDisponivel` em lib/armazenamento.ts, pela casca). Isto só
 * esconde o botão; a recusa de verdade é do service e do banco. Os padrões
 * valem só para componente montado fora da casca, como em teste.
 */
const ContextoDePermissoes = createContext({ podeCadastrar: true, imagensDisponiveis: true })

export function ProvedorDePermissoes({
  podeCadastrar,
  imagensDisponiveis,
  children,
}: {
  podeCadastrar: boolean
  imagensDisponiveis: boolean
  children: ReactNode
}) {
  return (
    <ContextoDePermissoes.Provider value={{ podeCadastrar, imagensDisponiveis }}>
      {children}
    </ContextoDePermissoes.Provider>
  )
}

/** Mostra o "cadastrar novo" de categoria, pessoa e local? */
export function usePodeCadastrar(): boolean {
  return useContext(ContextoDePermissoes).podeCadastrar
}

/** Há onde guardar logo e foto? Sem isso, o botão abre o "Em breve". */
export function useImagensDisponiveis(): boolean {
  return useContext(ContextoDePermissoes).imagensDisponiveis
}
