'use client'

import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { Botao } from './botao'

/**
 * Modal sobre Radix Dialog.
 *
 * Abrir modal é estado local, nunca rota (seção 9). Nada aqui lê ou escreve a
 * URL, e o conteúdo é montado só quando aberto — o formulário nasce limpo a
 * cada abertura sem precisar de reset manual.
 *
 * No celular vira folha ancorada embaixo: é onde o polegar alcança.
 */
interface PropsModal {
  aberto: boolean
  aoFechar: (aberto: boolean) => void
  titulo: string
  descricao?: string
  children: ReactNode
  rodape?: ReactNode
  largura?: 'estreito' | 'medio' | 'largo'
}

const LARGURAS = {
  estreito: 'sm:max-w-md',
  medio: 'sm:max-w-xl',
  largo: 'sm:max-w-3xl',
} as const

export function Modal({
  aberto,
  aoFechar,
  titulo,
  descricao,
  children,
  rodape,
  largura = 'medio',
}: PropsModal) {
  return (
    <Dialog.Root open={aberto} onOpenChange={aoFechar}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(7,6,11,0.6)] backdrop-blur-md" />
        <Dialog.Content
          className={cn(
            'fixed z-50 flex flex-col border border-[var(--vidro-borda)] bg-elevado',
            'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[var(--raio-grande)]',
            'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100vw-2rem)]',
            'sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[var(--raio-grande)]',
            'shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_40px_80px_-30px_rgba(0,0,0,0.9)]',
            LARGURAS[largura],
          )}
        >
          <div className="flex items-start justify-between gap-4 border-b border-linha px-6 pb-4 pt-6">
            <div className="min-w-0">
              <Dialog.Title className="display text-xl font-bold leading-tight text-tinta-forte">
                {titulo}
              </Dialog.Title>
              {descricao ? (
                <Dialog.Description className="mt-1 text-xs text-tinta3">
                  {descricao}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <Botao variante="fantasma" tamanho="icone-sm" aria-label="Fechar" className="-mr-1.5">
                <Fechar />
              </Botao>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>

          {rodape ? (
            <div className="flex items-center justify-end gap-3 border-t border-linha px-6 py-4">
              {rodape}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/**
 * Confirmação para ação destrutiva. Só existe onde a ação não é desfazível —
 * o resto do sistema prefere desfazer a perguntar.
 */
export function ModalDeConfirmacao({
  aberto,
  aoFechar,
  titulo,
  descricao,
  textoConfirmar = 'Confirmar',
  aoConfirmar,
  carregando,
}: {
  aberto: boolean
  aoFechar: (aberto: boolean) => void
  titulo: string
  descricao: string
  textoConfirmar?: string
  aoConfirmar: () => void
  carregando?: boolean
}) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={titulo}
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={() => aoFechar(false)}>
            Cancelar
          </Botao>
          <Botao variante="perigo" onClick={aoConfirmar} carregando={carregando}>
            {textoConfirmar}
          </Botao>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-tinta2">{descricao}</p>
    </Modal>
  )
}

function Fechar() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M3.5 3.5l7 7M10.5 3.5l-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
