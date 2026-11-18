'use client'

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import {
  COOKIE_DE_PREFERENCIAS,
  VALIDADE_DAS_PREFERENCIAS,
  escreverPreferencias,
  type Preferencias,
} from '@/lib/preferencias'

/*
 * O provedor guarda o mapa inteiro, que o layout do servidor leu do cookie. Cada
 * tela pega a sua chave pelo gancho; trocar grava o cookie de novo, para a
 * próxima visita já nascer certa (lib/preferencias.ts).
 */
const Contexto = createContext<{
  inicial: Preferencias
  gravar: (chave: string, valor: string) => void
}>({ inicial: {}, gravar: () => {} })

export function ProvedorDePreferencias({
  inicial,
  children,
}: {
  inicial: Preferencias
  children: ReactNode
}) {
  // Ref e não estado: gravar não precisa redesenhar ninguém além de quem mudou,
  // e quem mudou já tem o próprio estado.
  const atuais = useRef<Preferencias>({ ...inicial })
  const gravar = useCallback((chave: string, valor: string) => {
    atuais.current = { ...atuais.current, [chave]: valor }
    try {
      document.cookie = `${COOKIE_DE_PREFERENCIAS}=${escreverPreferencias(atuais.current)}; path=/; max-age=${VALIDADE_DAS_PREFERENCIAS}; samesite=lax`
    } catch {
      // Cookie bloqueado: a escolha vale até sair da tela, como antes.
    }
  }, [])
  const [valor] = useState(() => ({ inicial, gravar }))
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

/**
 * Estado local que se lembra entre visitas. Igual a `useState`, com duas
 * garantias: valor fora de `validos` (cookie forjado, opção que deixou de
 * existir) cai no padrão; e a escolha é gravada para a próxima visita.
 */
export function usePreferencia<T extends string>(
  chave: string,
  padrao: T,
  validos: ReadonlyArray<T>,
): [T, (valor: T) => void] {
  const { inicial, gravar } = useContext(Contexto)
  const salvo = inicial[chave]
  const [valor, setValor] = useState<T>(() =>
    salvo !== undefined && (validos as ReadonlyArray<string>).includes(salvo) ? (salvo as T) : padrao,
  )
  const mudar = useCallback(
    (novo: T) => {
      setValor(novo)
      gravar(chave, novo)
    },
    [chave, gravar],
  )
  return [valor, mudar]
}
