import type { ReactNode } from 'react'
import { cn } from '@/lib/ui'

/**
 * Faixa de aviso: o que pede atenção agora, com a ação que resolve.
 *
 * Do design system (seção 09, "Vazio e avisos"): vidro fino tingido do tom,
 * ícone, título no tom, uma linha de apoio e a ação à direita. Rosa para o que
 * já passou do prazo ou foi cancelado; violeta para o que ainda está orçado
 * e pede apuração; âmbar para o que só merece um olhar.
 *
 * Não é toast: fica no fluxo da página enquanto a condição existir.
 */
export type TomDeAviso = 'critico' | 'violeta' | 'atencao' | 'acento'

const TONS: Record<TomDeAviso, { caixa: string; titulo: string; icone: string }> = {
  critico: {
    caixa:
      'border-[rgba(255,77,109,0.28)] [background:linear-gradient(180deg,rgba(255,77,109,0.12)_0%,rgba(255,77,109,0.05)_100%)]',
    titulo: 'text-critico',
    icone: 'text-critico',
  },
  violeta: {
    caixa:
      'border-[rgba(169,139,255,0.26)] [background:linear-gradient(180deg,rgba(169,139,255,0.13)_0%,rgba(169,139,255,0.05)_100%)]',
    titulo: 'text-previsto',
    icone: 'text-previsto',
  },
  atencao: {
    caixa:
      'border-[rgba(255,194,75,0.3)] [background:linear-gradient(180deg,rgba(255,194,75,0.1)_0%,rgba(255,194,75,0.04)_100%)]',
    titulo: 'text-atencao',
    icone: 'text-atencao',
  },
  acento: {
    caixa:
      'border-[rgba(188,242,63,0.28)] [background:linear-gradient(180deg,rgba(188,242,63,0.1)_0%,rgba(188,242,63,0.03)_100%)]',
    titulo: 'text-acento',
    icone: 'text-acento',
  },
}

export function FaixaDeAviso({
  tom,
  icone,
  titulo,
  children,
  acao,
  empilhado = false,
  className,
}: {
  tom: TomDeAviso
  icone?: ReactNode
  /** Frase curta no tom: "Evento cancelado.", "14 contas vencidas". */
  titulo?: ReactNode
  /** Linha de apoio, em tinta neutra. */
  children?: ReactNode
  acao?: ReactNode
  /** Título numa linha e apoio embaixo, em vez de uma frase só. */
  empilhado?: boolean
  className?: string
}) {
  const estilo = TONS[tom]
  return (
    <div
      role={tom === 'critico' ? 'alert' : 'status'}
      className={cn(
        'flex flex-wrap items-center gap-x-3.5 gap-y-3 rounded-[var(--raio-medio)] border px-5 py-4',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md',
        estilo.caixa,
        className,
      )}
    >
      {icone ? (
        <span className={cn('shrink-0 [&>svg]:size-5', estilo.icone)} aria-hidden>
          {icone}
        </span>
      ) : null}
      <div className="min-w-0 flex-1 basis-64">
        {empilhado ? (
          <>
            <p className={cn('text-sm font-semibold leading-snug', estilo.titulo)}>{titulo}</p>
            {children ? <p className="num mt-0.5 text-xs text-tinta2">{children}</p> : null}
          </>
        ) : (
          <p className="text-sm leading-snug">
            {titulo ? <span className={cn('font-semibold', estilo.titulo)}>{titulo} </span> : null}
            {children ? <span className="text-tinta">{children}</span> : null}
          </p>
        )}
      </div>
      {acao ? <div className="flex shrink-0 items-center gap-2">{acao}</div> : null}
    </div>
  )
}
