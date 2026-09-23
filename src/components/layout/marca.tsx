import { NOME_DO_PRODUTO } from '@/lib/marca'
import { cn } from '@/lib/ui'

/**
 * A marca do produto: sinal + logotipo, como no design system.
 *
 * O sinal é um arco de palco — a boca de cena — recortado em escuro sobre um
 * quadrado lima de cantos generosos. É a única peça de lima cheio que fica o
 * tempo todo na tela, e ela cabe na regra 1 ("neon com parcimônia"): é a marca,
 * não uma ação competindo com o botão principal.
 *
 * O logotipo é Syne 800, a voz do produto. O nome vem de `NOME_DO_PRODUTO`
 * (`lib/marca.ts`) — `Camarim` é codinome e a troca precisa continuar sendo
 * indolor.
 */
export function Marca({
  className,
  tamanho = 'normal',
}: {
  className?: string
  tamanho?: 'normal' | 'grande'
}) {
  return (
    <span className={cn('flex items-center gap-3', className)}>
      <SinalDaMarca className={cn('shrink-0', tamanho === 'grande' ? 'size-10' : 'size-8')} />
      <span
        className={cn(
          'display font-extrabold leading-none tracking-[-0.03em] text-tinta-forte',
          tamanho === 'grande' ? 'text-2xl' : 'text-xl',
        )}
      >
        {NOME_DO_PRODUTO}
      </span>
    </span>
  )
}

/**
 * Só o sinal, sem o nome. Para onde o nome não cabe — cabeçalho de celular,
 * favicon, assinatura de e-mail.
 */
export function SinalDaMarca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 60" fill="none" aria-hidden className={className}>
      <rect width="60" height="60" rx="18" fill="#BCF23F" />
      <path
        d="M17 45V27a13 13 0 0 1 26 0v18"
        stroke="#07060B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path d="M30 45V31" stroke="#07060B" strokeWidth="5" strokeLinecap="round" />
    </svg>
  )
}
