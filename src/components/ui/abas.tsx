'use client'

import * as Tabs from '@radix-ui/react-tabs'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/ui'
import { Contador } from './basicos'

/**
 * Abas.
 *
 * Estado local, nunca rota (seções 8 e 9). Trocar de aba não navega, não mexe
 * na URL e não pode mostrar indicador de carregamento: o conteúdo de todas as
 * abas do evento chega junto no carregamento inicial da rota.
 *
 * ## A troca precisa ser instantânea. De verdade.
 *
 * Duas tentativas anteriores erraram por lados opostos:
 *
 * - Montar tudo de uma vez (`forceMount` sem controle) paga o custo inteiro no
 *   carregamento — dezenas de componentes Radix vivos antes do usuário pedir.
 * - Pré-aquecer em segundo plano, escalonado por `requestIdleCallback` e
 *   `useTransition`, parecia a saída elegante, mas tinha uma falha: se o clique
 *   chegasse ANTES do aquecimento terminar, a montagem entrava como transição
 *   — e o React pode adiar a aparição do conteúdo de uma transição, o que
 *   sentia como atraso no clique. Exatamente o que não pode acontecer.
 *
 * A solução que sobrou, e que é a certa: **montar TODAS as abas de uma vez, um
 * único efeito, logo após a primeira pintura.** Sem escalonar, sem esperar
 * ociosidade, sem transição. O efeito roda a poucos milissegundos do primeiro
 * frame — muito antes dos ~200ms que um clique humano leva para acontecer — e
 * depois disso TODO clique em aba é só troca de `data-state` por CSS: nenhuma
 * montagem, nenhum render de conteúdo, nada entre o clique e a tela.
 *
 * Isto só é seguro porque a tela do evento já foi cortada para ~570 nós de DOM
 * (ver DESAFIOS.md 1.17) — montar tudo de uma vez custa um render, não uma
 * enxurrada. Se uma tela nova crescer muito mais pesada que esta, revisite;
 * até lá, um clique de aba não deveria custar mais que um repaint.
 *
 * Nada disso fere a seção 9: os dados de todas as abas já vieram no
 * carregamento inicial da rota — o efeito só monta React, não busca nada.
 */
export interface DefinicaoAba {
  valor: string
  rotulo: string
  /** Contagem ao lado do rótulo: "Custos 12". Some quando zero. */
  contagem?: number
  /** Tom do contador: lima para o que tem linha, âmbar para o que está em aberto. */
  tomContagem?: 'neutro' | 'acento' | 'atencao'
  conteudo: ReactNode
}

export function Abas({
  abas,
  ativa,
  aoMudar,
  className,
  acoes,
}: {
  abas: DefinicaoAba[]
  ativa: string
  aoMudar: (valor: string) => void
  className?: string
  /** Botões à direita da barra de abas: "Adicionar linha", filtros. */
  acoes?: ReactNode
}) {
  // As abas já montadas. A ativa inicial entra desde o primeiro render; as
  // demais entram todas juntas no efeito abaixo, logo depois do primeiro
  // paint — não há estado intermediário de "algumas montadas, outras não"
  // que um clique possa pegar pela metade.
  const [vistas, setVistas] = useState<Set<string>>(() => new Set([ativa]))

  const chaveDasAbas = abas.map((aba) => aba.valor).join('|')

  useEffect(() => {
    // Roda uma vez, logo após o primeiro paint. Monta tudo de uma tacada — sem
    // escalonar por aba, sem `requestIdleCallback`: o objetivo é terminar
    // ANTES que o usuário consiga clicar, não "quando o navegador tiver folga".
    setVistas(new Set(abas.map((aba) => aba.valor)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveDasAbas])

  function trocar(valor: string) {
    aoMudar(valor)
    // Rede de segurança: se por algum motivo esta aba ainda não montou (efeito
    // acima ainda não rodou), monta na hora, sem transição — melhor um clique
    // raríssimo um pouco mais pesado do que um clique comum atrasado.
    if (!vistas.has(valor)) {
      setVistas((atuais) => new Set(atuais).add(valor))
    }
  }

  return (
    <Tabs.Root value={ativa} onValueChange={trocar} className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-linha">
        <Tabs.List className="-mb-px flex gap-7 overflow-x-auto" aria-label="Seções do evento">
          {abas.map((aba) => (
            <Tabs.Trigger
              key={aba.valor}
              value={aba.valor}
              className={cn(
                'relative flex shrink-0 items-center gap-2 border-b-2 border-transparent pb-3 pt-1',
                'text-base font-medium text-tinta3',
                'transition-colors duration-[var(--dur-1)] ease-[var(--ease-padrao)]',
                'hover:text-tinta2',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foco',
                'data-[state=active]:border-acento data-[state=active]:font-semibold data-[state=active]:text-tinta-forte',
              )}
            >
              {aba.rotulo}
              {aba.contagem ? <Contador valor={aba.contagem} tom={aba.tomContagem} /> : null}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {acoes ? <div className="flex shrink-0 items-center gap-2 pb-1.5">{acoes}</div> : null}
      </div>

      {abas.map((aba) => (
        <Tabs.Content
          key={aba.valor}
          value={aba.valor}
          forceMount
          // Fora da aba ativa, some por CSS — nada é desmontado depois de aberto.
          // O conteúdo só é criado quando a aba já foi vista (aberta ou aquecida).
          className="data-[state=inactive]:hidden"
        >
          {vistas.has(aba.valor) ? aba.conteudo : null}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  )
}
