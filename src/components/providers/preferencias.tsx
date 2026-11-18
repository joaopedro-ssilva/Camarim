'use client'

import {
  createContext,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  COOKIE_DE_PREFERENCIAS,
  VALIDADE_DAS_PREFERENCIAS,
  escreverPreferencias,
  type Preferencias,
} from '@/lib/preferencias'

/*
 * O provedor guarda o mapa inteiro, que o layout do servidor leu do cookie, e
 * avisa QUEM LÊ A MESMA CHAVE quando ela muda: as grades de custos e receitas
 * ficam montadas juntas (abas), e compactar uma tem de compactar a outra.
 * Gravar escreve o cookie de novo, para a próxima visita já nascer certa
 * (lib/preferencias.ts).
 */
interface Armazem {
  ler: (chave: string) => string | undefined
  gravar: (chave: string, valor: string) => void
  assinar: (ouvinte: () => void) => () => void
}

const Contexto = createContext<Armazem | null>(null)

function criarArmazem(inicial: Preferencias): Armazem {
  let atuais: Preferencias = { ...inicial }
  const ouvintes = new Set<() => void>()
  return {
    ler: (chave) => atuais[chave],
    gravar: (chave, valor) => {
      atuais = { ...atuais, [chave]: valor }
      try {
        document.cookie = `${COOKIE_DE_PREFERENCIAS}=${escreverPreferencias(atuais)}; path=/; max-age=${VALIDADE_DAS_PREFERENCIAS}; samesite=lax`
      } catch {
        // Cookie bloqueado: a escolha vale até sair da tela, como antes.
      }
      for (const ouvinte of ouvintes) ouvinte()
    },
    assinar: (ouvinte) => {
      ouvintes.add(ouvinte)
      return () => ouvintes.delete(ouvinte)
    },
  }
}

export function ProvedorDePreferencias({
  inicial,
  children,
}: {
  inicial: Preferencias
  children: ReactNode
}) {
  const [armazem] = useState(() => criarArmazem(inicial))
  return <Contexto.Provider value={armazem}>{children}</Contexto.Provider>
}

const SEM_PROVEDOR: Armazem = { ler: () => undefined, gravar: () => {}, assinar: () => () => {} }

/**
 * Estado que se lembra entre visitas. Igual a `useState`, com três garantias:
 * valor fora de `validos` (cookie forjado, opção que deixou de existir) cai no
 * padrão; a escolha é gravada para a próxima visita; e todo componente que lê
 * a mesma chave muda junto.
 */
export function usePreferencia<T extends string>(
  chave: string,
  padrao: T,
  validos: ReadonlyArray<T>,
): [T, (valor: T) => void] {
  const armazem = useContext(Contexto) ?? SEM_PROVEDOR
  const ler = () => {
    const salvo = armazem.ler(chave)
    return salvo !== undefined && (validos as ReadonlyArray<string>).includes(salvo) ? (salvo as T) : padrao
  }
  const valor = useSyncExternalStore(armazem.assinar, ler, ler)
  const mudar = useCallback((novo: T) => armazem.gravar(chave, novo), [armazem, chave])
  return [valor, mudar]
}
