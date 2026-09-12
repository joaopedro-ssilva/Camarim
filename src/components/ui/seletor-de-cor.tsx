'use client'

import * as Popover from '@radix-ui/react-popover'
import type { ReactNode } from 'react'
import {
  CLASSES_DA_COR,
  CORES_DE_IDENTIDADE,
  ROTULO_DA_COR,
  corDeIdentidade,
  type CorDeIdentidade,
} from '@/lib/cores'
import { cn } from '@/lib/ui'

/**
 * Seletor da cor de identidade: oito opções num popover.
 *
 * Não é um seletor de cor livre, e isso é decisão de produto, não limitação —
 * ver o cabeçalho de `lib/cores.ts`. Oito amostras cabem num popover pequeno,
 * são escolhidas num clique e nunca produzem uma combinação ilegível.
 *
 * O gatilho mostra a cor ATUAL, que pode ser a derivada do nome quando ninguém
 * escolheu nada. Assim o usuário vê que já existe uma cor antes de decidir
 * trocá-la — em vez de um quadrado vazio sugerindo que falta preencher algo.
 */
export function SeletorDeCor({
  nome,
  cor,
  desabilitado,
  aoEscolher,
  conteudo,
  className,
}: {
  nome: string
  cor: string | null | undefined
  desabilitado?: boolean
  aoEscolher: (cor: CorDeIdentidade) => void
  /**
   * O que o gatilho mostra. Padrão: um ponto da cor, que é o certo em lista
   * densa. O formulário do evento passa o emblema com as iniciais — ali o
   * usuário precisa ver o MESMO desenho que vai aparecer nas telas.
   */
  conteudo?: ReactNode
  className?: string
}) {
  const atual = corDeIdentidade(cor, nome)

  if (desabilitado) {
    return (
      <span
        aria-hidden
        className={cn(
          'inline-block size-3 shrink-0 rounded-full',
          CLASSES_DA_COR[atual].ponto,
          className,
        )}
      />
    )
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={`Cor de ${nome}: ${ROTULO_DA_COR[atual]}. Trocar.`}
        className={cn(
          'alvo-de-toque grid shrink-0 place-items-center rounded-full',
          conteudo ? '' : 'size-5',
          'transition-transform duration-[var(--dur-1)] hover:scale-110',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
          className,
        )}
      >
        {conteudo ?? <span className={cn('size-3 rounded-full', CLASSES_DA_COR[atual].ponto)} />}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          className={cn(
            'z-50 rounded-[var(--raio)] border border-linha-forte bg-elevado p-2',
            'shadow-[var(--elev-2)]',
            'animate-[surgir_var(--dur-2)_var(--ease-padrao)]',
          )}
        >
          <div className="grid grid-cols-4 gap-1.5">
            {CORES_DE_IDENTIDADE.map((opcao) => (
              <Popover.Close
                key={opcao}
                onClick={() => aoEscolher(opcao)}
                aria-label={ROTULO_DA_COR[opcao]}
                title={ROTULO_DA_COR[opcao]}
                className={cn(
                  'grid size-7 place-items-center rounded-[var(--raio-pequeno)]',
                  'transition-transform duration-[var(--dur-1)] hover:scale-105',
                  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco',
                  opcao === atual && 'ring-1 ring-inset ring-linha-forte',
                )}
              >
                <span className={cn('size-4 rounded-full', CLASSES_DA_COR[opcao].ponto)} />
              </Popover.Close>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
