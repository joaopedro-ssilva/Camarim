'use client'

import * as Select from '@radix-ui/react-select'
import { cn } from '@/lib/ui'

/**
 * Seleção sobre Radix Select. Usada em categoria, pessoa, status e canal.
 *
 * Radix e não <select> nativo porque a grade precisa de item com duas linhas
 * (nome + valor padrão da pessoa) e de navegação por teclado consistente entre
 * Windows e Mac. O <select> nativo continua sendo a escolha certa em filtro
 * simples de uma palavra — ver FiltroSimples abaixo.
 */

export interface OpcaoSelecao {
  valor: string
  rotulo: string
  /** Segunda linha do item: valor padrão da pessoa, natureza da categoria. */
  detalhe?: string
  desabilitada?: boolean
}

interface PropsSelecao {
  valor: string | null
  aoMudar: (valor: string) => void
  opcoes: OpcaoSelecao[]
  placeholder?: string
  id?: string
  className?: string
  desabilitado?: boolean
  'aria-invalid'?: boolean
  'aria-describedby'?: string
  'aria-label'?: string
}

export function Selecao({
  valor,
  aoMudar,
  opcoes,
  placeholder = 'selecionar',
  id,
  className,
  desabilitado,
  ...aria
}: PropsSelecao) {
  return (
    <Select.Root value={valor ?? undefined} onValueChange={aoMudar} disabled={desabilitado}>
      <Select.Trigger
        id={id}
        {...aria}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-[var(--raio)]',
          'border border-linha-forte bg-afundado px-3 text-sm text-tinta',
          'transition-colors duration-75 hover:border-linha-forte',
          'data-[placeholder]:text-tinta3',
          'aria-[invalid=true]:border-negativo',
          'disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <Select.Value placeholder={placeholder} />
        <Select.Icon className="shrink-0 text-tinta3">
          <Chevron />
        </Select.Icon>
      </Select.Trigger>

      <Select.Portal>
        <Select.Content
          position="popper"
          sideOffset={4}
          className={cn(
            'z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden',
            'rounded-[var(--raio-grande)] border border-linha-forte bg-elevado',
            'shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]',
          )}
        >
          <Select.Viewport className="p-1">
            {opcoes.map((opcao) => (
              <Select.Item
                key={opcao.valor}
                value={opcao.valor}
                disabled={opcao.desabilitada}
                className={cn(
                  'relative flex cursor-default select-none flex-col rounded-[var(--raio)]',
                  'px-2 py-1.5 pr-7 text-sm text-tinta outline-none',
                  'data-[highlighted]:bg-realce',
                  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
                )}
              >
                <Select.ItemText>{opcao.rotulo}</Select.ItemText>
                {opcao.detalhe ? (
                  <span className="num text-xs text-tinta3">{opcao.detalhe}</span>
                ) : null}
                <Select.ItemIndicator className="absolute right-2 top-1.5 text-acento">
                  <Confere />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
            {opcoes.length === 0 ? (
              <p className="px-2 py-3 text-center text-sm text-tinta3">Nada cadastrado ainda</p>
            ) : null}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}

/**
 * Filtro de uma palavra. Nativo de propósito: abre instantâneo, funciona no
 * teclado do celular e não precisa de portal.
 */
export function FiltroSimples({
  valor,
  aoMudar,
  opcoes,
  rotulo,
  className,
}: {
  valor: string
  aoMudar: (valor: string) => void
  opcoes: Array<{ valor: string; rotulo: string }>
  rotulo: string
  className?: string
}) {
  return (
    <select
      aria-label={rotulo}
      value={valor}
      onChange={(evento) => aoMudar(evento.target.value)}
      className={cn(
        'h-9 rounded-[var(--raio)] border border-linha bg-elevado px-2.5 text-sm text-tinta2',
        'hover:border-linha-forte hover:text-tinta',
        className,
      )}
    >
      {opcoes.map((opcao) => (
        <option key={opcao.valor} value={opcao.valor}>
          {opcao.rotulo}
        </option>
      ))}
    </select>
  )
}

function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function Confere() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path
        d="M2.5 6.5 5 9l4.5-6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
