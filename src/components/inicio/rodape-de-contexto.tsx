import { formatarDataCurta, formatarHora, hojeISO } from '@/lib/dates'

/**
 * Rodapé de contexto.
 *
 * Diz DE QUANDO são os números acima e em que fuso foram calculados. Num
 * produto onde a festa de sexta termina sábado e o dono confere a conta às
 * quatro da manhã, saber a referência temporal não é detalhe.
 *
 * Não há "sistema online" nem frase de efeito: se a página desenhou, ela está
 * online, e dizer isso ocupa espaço permanente para não informar nada.
 */
export function RodapeDeContexto({ timezone }: { timezone: string }) {
  const agora = new Date()

  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-linha px-4 py-3 text-2xs text-tinta3 sm:px-6">
      <span>Lançamentos considerados até {formatarDataCurta(hojeISO(timezone))}</span>
      <span className="num">
        Atualizado às {formatarHora(agora, timezone)}, fuso {timezone}
      </span>
    </footer>
  )
}
