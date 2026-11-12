'use client'

import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'

/**
 * Menu de ações (duplicar, arquivar, excluir). Vidro, porque flutua.
 * Fica atrás de um botão de ícone para não gastar largura na grade.
 *
 * Item de perigo fica por último e separado por um divisor — é o desenho do
 * design system, e a distância é o que evita o clique errado.
 */
export interface ItemDeMenu {
  rotulo: string
  aoEscolher: () => void
  perigo?: boolean
  /** Divisor antes do item, como o de perigo, para uma ação que não é escolha da lista. */
  separado?: boolean
  desabilitado?: boolean
  /** Motivo da desabilitação, mostrado como title. */
  motivo?: string
  icone?: ReactNode
}

export function Menu({
  gatilho,
  itens,
  alinhamento = 'end',
  titulo,
}: {
  gatilho: ReactNode
  itens: ItemDeMenu[]
  alinhamento?: 'start' | 'center' | 'end'
  /** Cabeçalho em caixa alta: o nome do que o menu afeta. */
  titulo?: string
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{gatilho}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={alinhamento}
          sideOffset={4}
          className={cn(
            'camada-entra z-50 min-w-48 rounded-[var(--raio-medio)] border border-[var(--vidro-borda)] p-1.5',
            'max-h-[min(26rem,var(--radix-dropdown-menu-content-available-height))] overflow-y-auto',
            'bg-realce/90 shadow-elev2 backdrop-blur-xl',
          )}
        >
          {titulo ? (
            <DropdownMenu.Label className="rotulo truncate px-3 pb-1.5 pt-1.5">
              {titulo}
            </DropdownMenu.Label>
          ) : null}
          {itens.map((item, indice) => (
            <DropdownMenu.Group key={item.rotulo}>
              {(item.perigo || item.separado) && indice > 0 ? (
                <DropdownMenu.Separator className="mx-1 my-1 h-px bg-linha" />
              ) : null}
              <DropdownMenu.Item
                disabled={item.desabilitado}
                onSelect={item.aoEscolher}
                title={item.motivo}
                className={cn(
                  'flex cursor-default items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-medium outline-none',
                  '[&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:text-tinta3',
                  'data-[highlighted]:bg-white/[0.07]',
                  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
                  item.perigo ? 'text-critico [&>svg]:!text-critico' : 'text-tinta',
                )}
              >
                {item.icone}
                {item.rotulo}
              </DropdownMenu.Item>
            </DropdownMenu.Group>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export function IconeReticencias() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </svg>
  )
}
