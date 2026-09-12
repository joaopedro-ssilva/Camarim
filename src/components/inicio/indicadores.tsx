import Link from 'next/link'
import { Valor } from '@/components/ui/basicos'
import { IconeChevron, IconeMoeda, IconeCalendario, IconePublico } from '@/components/ui/icones'
import { formatarHora } from '@/lib/dates'
import { cn, plural } from '@/lib/ui'
import type { EventoDetalhado } from '@/modules/eventos/types'
import type { PontoDeEquilibrio } from '@/modules/relatorios/domain/calculos'

/**
 * Os três indicadores de apoio.
 *
 * Aqui os cartões se justificam: cada um é um ALVO DE NAVEGAÇÃO, e a moldura
 * com chevron é o que promete isso. Cartão que não leva a lugar nenhum é
 * decoração; este leva, e por isso a borda ganhou o direito de existir.
 *
 * A hierarquia da tela é 1 dominante + 3 de apoio. Quatro peças de peso
 * idêntico — o que existia antes — obriga a ler as quatro para achar a que
 * importa.
 */
export function Indicadores({
  totalEmAberto,
  contasEmAberto,
  contasVencidas,
  proximo,
  diasAteProximo,
  equilibrio,
  timezone,
}: {
  totalEmAberto: number
  contasEmAberto: number
  contasVencidas: number
  proximo: EventoDetalhado | null
  diasAteProximo: number | null
  equilibrio: PontoDeEquilibrio | null
  timezone: string
}) {
  const acimaDaCapacidade =
    equilibrio?.viavel &&
    proximo?.capacidade != null &&
    equilibrio.pagantesNecessarios > proximo.capacidade

  return (
    <div className="grid gap-3 px-4 py-4 sm:px-6 md:grid-cols-3">
      <Cartao
        rotulo="A pagar em aberto"
        Icone={IconeMoeda}
        href={proximo ? `/eventos/${proximo.id}` : '/eventos'}
      >
        {contasEmAberto === 0 ? (
          <>
            <p className="text-xl text-tinta2">Nada em aberto</p>
            <p className="mt-1 text-xs text-tinta3">todos os custos lançados estão pagos</p>
          </>
        ) : (
          <>
            <Valor centavos={totalEmAberto} className="cifra text-xl" />
            <p className="mt-1 text-xs text-tinta3">
              {plural(contasEmAberto, 'conta', 'contas')}
              {contasVencidas > 0 ? (
                <span className="text-critico">
                  {', '}
                  {contasVencidas === 1 ? '1 vencida' : `${contasVencidas} vencidas`}
                </span>
              ) : null}
            </p>
          </>
        )}
      </Cartao>

      <Cartao
        rotulo="Próxima festa"
        Icone={IconeCalendario}
        href={proximo ? `/eventos/${proximo.id}` : '/eventos'}
      >
        {proximo ? (
          <>
            <p className="text-xl text-tinta">
              {diasAteProximo === 0
                ? 'É hoje'
                : diasAteProximo === 1
                  ? 'Amanhã'
                  : `Em ${diasAteProximo} dias`}
            </p>
            <p className="mt-1 truncate text-xs text-tinta3">{proximo.nome}</p>
            <p className="num mt-0.5 text-xs text-tinta3">
              {formatarHora(proximo.dataInicio, timezone)}
              <span aria-hidden className="mx-1 text-tinta3/60">
                —
              </span>
              {formatarHora(proximo.dataFim, timezone)}
            </p>
          </>
        ) : (
          <>
            <p className="text-xl text-tinta2">Nada agendado</p>
            <p className="mt-1 text-xs text-tinta3">duplique a última e ajuste a data</p>
          </>
        )}
      </Cartao>

      <Cartao
        rotulo="Para a próxima zerar"
        Icone={IconePublico}
        href={proximo ? `/eventos/${proximo.id}` : '/eventos'}
      >
        {equilibrio === null ? (
          <>
            <p className="text-xl text-tinta2">—</p>
            <p className="mt-1 text-xs text-tinta3">sem evento apurado para servir de base</p>
          </>
        ) : equilibrio.viavel ? (
          <>
            <p className={cn('cifra text-xl', acimaDaCapacidade ? 'valor-negativo' : 'text-tinta')}>
              {equilibrio.pagantesNecessarios}
              <span className="ml-1.5 text-sm font-normal text-tinta2">
                {equilibrio.pagantesNecessarios === 1 ? 'pagante' : 'pagantes'}
              </span>
            </p>
            <p className="mt-1 text-xs text-tinta3">
              {proximo?.capacidade
                ? `de ${proximo.capacidade} lugares`
                : 'sem capacidade cadastrada'}
              {acimaDaCapacidade ? (
                <span className="text-critico"> — não cabe</span>
              ) : null}
            </p>
          </>
        ) : (
          <>
            <p className="valor-negativo text-xl">Não fecha</p>
            <p className="mt-1 line-clamp-2 text-xs text-tinta3">{equilibrio.motivo}</p>
          </>
        )}
      </Cartao>
    </div>
  )
}

function Cartao({
  rotulo,
  Icone,
  href,
  children,
}: {
  rotulo: string
  Icone: (props: { className?: string }) => React.ReactNode
  href: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        'group flex gap-3 rounded-[var(--raio-grande)] border border-linha',
        'items-center bg-elevado px-4 py-3.5 transition-colors',
        'duration-[var(--dur-1)] ease-[var(--ease-padrao)] hover:border-linha-forte',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-[var(--raio)] bg-realce text-tinta3 transition-colors duration-[var(--dur-1)] group-hover:text-tinta2">
        <Icone className="size-4" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-xs text-tinta3">{rotulo}</span>
        <span className="mt-1 block">{children}</span>
      </span>

      <IconeChevron className="size-4 shrink-0 text-tinta3 transition-transform duration-[var(--dur-1)] group-hover:translate-x-0.5 group-hover:text-tinta2" />
    </Link>
  )
}
