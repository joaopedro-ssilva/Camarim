'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'

/**
 * Menu de ações de linha (duplicar, arquivar, excluir).
 * Fica atrás de um botão de ícone para não gastar largura na grade.
 */
export interface ItemDeMenu {
  rotulo: string
  aoEscolher: () => void
  perigo?: boolean
  desabilitado?: boolean
  /** Motivo da desabilitação, mostrado como title. */
  motivo?: string
}

export function Menu({
  gatilho,
  itens,
  alinhamento = 'end',
}: {
  gatilho: ReactNode
  itens: ItemDeMenu[]
  alinhamento?: 'start' | 'center' | 'end'
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{gatilho}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={alinhamento}
          sideOffset={4}
          className={cn(
            'z-50 min-w-44 rounded-[var(--raio-grande)] border border-linha-forte bg-elevado p-1',
            'shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]',
          )}
        >
          {itens.map((item) => (
            <DropdownMenu.Item
              key={item.rotulo}
              disabled={item.desabilitado}
              onSelect={item.aoEscolher}
              title={item.motivo}
              className={cn(
                'cursor-default rounded-[var(--raio)] px-2 py-1.5 text-sm outline-none',
                'data-[highlighted]:bg-realce',
                'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
                item.perigo ? 'text-negativo' : 'text-tinta',
              )}
            >
              {item.rotulo}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export function IconeReticencias() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="7" r="1.25" />
      <circle cx="7" cy="7" r="1.25" />
      <circle cx="11" cy="7" r="1.25" />
    </svg>
  )
}
