'use client'

import { createContext, useContext, type ReactNode } from 'react'

/**
 * Se o envio de e-mail está ligado (`lib/email-disponivel.ts`), para as telas
 * de cliente. O valor vem do servidor pelo layout raiz; o padrão `true` vale só
 * para componente montado fora do provedor, como em teste.
 */
const ContextoDoEmail = createContext(true)

export function ProvedorDoEmail({ disponivel, children }: { disponivel: boolean; children: ReactNode }) {
  return <ContextoDoEmail.Provider value={disponivel}>{children}</ContextoDoEmail.Provider>
}

export function useEmailDisponivel(): boolean {
  return useContext(ContextoDoEmail)
}
