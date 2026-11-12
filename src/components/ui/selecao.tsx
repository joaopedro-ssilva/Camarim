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
    <Select.Root
      value={valor ?? undefined}
      /*
       * '' nunca é escolha: o Radix proíbe item com valor vazio. Ele chega
       * quando o valor aponta para uma opção que ainda não está na lista — o
       * <select> escondido do Radix cai para '' e dispara change. Era o que
       * apagava o local recém-cadastrado no formulário do evento: o id novo
       * chegava um quadro antes da lista que o contém.
       */
      onValueChange={(escolhido) => {
        if (escolhido !== '') aoMudar(escolhido)
      }}
      disabled={desabilitado}
    >
      <Select.Trigger
        id={id}
        {...aria}
        className={cn(
          'flex h-11.5 w-full items-center justify-between gap-2 rounded-[var(--raio)]',
          'border border-linha-forte bg-afundado px-3.5 text-sm text-tinta',
          'transition-[border-color,box-shadow] duration-[var(--dur-1)]',
          'focus:border-[rgba(188,242,63,0.5)] focus:shadow-[0_0_0_3px_rgba(188,242,63,0.14)] focus:outline-none',
          'data-[placeholder]:text-tinta3',
          'aria-[invalid=true]:border-[rgba(255,77,109,0.55)]',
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
            'camada-entra rounded-[var(--raio-medio)] border border-[var(--vidro-borda)] bg-realce/95',
            'shadow-elev2 backdrop-blur-xl',
          )}
        >
          <Select.Viewport className="p-1.5">
            {opcoes.map((opcao) => (
              <Select.Item
                key={opcao.valor}
                value={opcao.valor}
                disabled={opcao.desabilitada}
                className={cn(
                  'relative flex cursor-default select-none flex-col rounded-[10px]',
                  'px-2.5 py-2 pr-8 text-sm text-tinta outline-none',
                  'data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-tinta-forte',
                  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
                )}
              >
                <Select.ItemText>{opcao.rotulo}</Select.ItemText>
                {opcao.detalhe ? (
                  <span className="num text-xs text-tinta3">{opcao.detalhe}</span>
                ) : null}
                <Select.ItemIndicator className="absolute right-2.5 top-2.5 text-acento">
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
        'vidro-fino h-11 rounded-[10px] px-3 text-sm font-medium text-tinta',
        'hover:text-tinta-forte [&>option]:bg-realce [&>option]:text-tinta',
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
