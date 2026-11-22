'use client'

import { usePreferencia } from '@/components/providers/preferencias'
import { IconeLista } from '@/components/ui/icones'
import { cn } from '@/lib/ui'

export type Densidade = 'confortavel' | 'compacta'

/**
 * Linhas compactas na grade: para quem lança festa de 60 custos e quer ver mais
 * linhas sem rolar. Preferência DA PESSOA (cookie, lib/preferencias.ts), não
 * da organização — é gosto de olho, e a mesma conta tem quem prefira o
 * respiro. Custos e receitas leem a mesma chave e mudam juntas.
 *
 * O efeito mora no CSS (`.grade-densa[data-densidade="compacta"]`): só o
 * respiro das células editáveis diminui; texto, alvo de foco e colunas ficam.
 */
export function useDensidadeDaGrade(): [Densidade, () => void] {
  const [densidade, setDensidade] = usePreferencia<Densidade>('grade.densidade', 'confortavel', [
    'confortavel',
    'compacta',
  ])
  return [densidade, () => setDensidade(densidade === 'compacta' ? 'confortavel' : 'compacta')]
}

/**
 * A mesma escolha para as tabelas de LEITURA (Eventos em Tabela, Comparativo),
 * em chave própria: o CSS é `.tabela-leitura[data-densidade="compacta"]`.
 */
export function useDensidadeDaLeitura(): [Densidade, () => void] {
  const [densidade, setDensidade] = usePreferencia<Densidade>('leitura.densidade', 'confortavel', [
    'confortavel',
    'compacta',
  ])
  return [densidade, () => setDensidade(densidade === 'compacta' ? 'confortavel' : 'compacta')]
}

export function BotaoDeDensidade({ densidade, alternar }: { densidade: Densidade; alternar: () => void }) {
  const compacta = densidade === 'compacta'
  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={compacta}
      title={compacta ? 'Voltar às linhas confortáveis' : 'Linhas compactas: mais linhas na tela'}
      className={cn(
        'grid size-9 place-items-center rounded-[10px] border transition-colors duration-[var(--dur-1)]',
        compacta
          ? 'border-acento-borda bg-acento-suave text-acento'
          : 'border-linha-forte text-tinta3 hover:text-tinta',
      )}
    >
      <IconeLista className="size-4" />
      <span className="sr-only">Linhas compactas</span>
    </button>
  )
}
