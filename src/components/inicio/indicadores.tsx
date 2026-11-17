import Link from 'next/link'
import type { ReactNode } from 'react'
import { Valor } from '@/components/ui/basicos'
import { IconeCalendario, IconeChevron, IconePessoas, IconeRecibo } from '@/components/ui/icones'
import type { AjustesDeTela } from '@/lib/ajustes'
import { formatarHora } from '@/lib/dates'
import { formatarBRL } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import type { EventoDetalhado } from '@/modules/eventos/types'
import type { PontoDeEquilibrio } from '@/modules/relatorios/domain/calculos'

/**
 * Os três cards de indicador (design system, seção 06): rótulo pequeno, número
 * grande, contexto embaixo. Vidro, porque resumem — e cada um é ALVO DE
 * NAVEGAÇÃO, que é o que dá à moldura com chevron o direito de existir.
 *
 * O quadrado do ícone carrega o tom do assunto: rosa para o que se deve,
 * violeta para o que ainda vai acontecer, lima para a meta de público.
 */
export function Indicadores({
  totalEmAberto,
  contasEmAberto,
  contasVencidas,
  proximo,
  diasAteProximo,
  equilibrio,
  ticketDeReferenciaCentavos,
  timezone,
  ajustes,
}: {
  totalEmAberto: number
  contasEmAberto: number
  contasVencidas: number
  proximo: EventoDetalhado | null
  diasAteProximo: number | null
  equilibrio: PontoDeEquilibrio | null
  ticketDeReferenciaCentavos: number | null
  timezone: string
  /** Quais cartões esta organização vê. Ver lib/ajustes.ts. */
  ajustes: AjustesDeTela
}) {
  const acimaDaCapacidade =
    equilibrio?.viavel &&
    proximo?.capacidade != null &&
    equilibrio.pagantesNecessarios > proximo.capacidade

  const destinoDoProximo = proximo ? `/eventos/${proximo.id}` : '/eventos'

  /*
   * Quantas colunas a grade tem é quantos cartões existem. Fixar em três
   * deixaria, com "A pagar" desligado, um vazio do tamanho de um cartão no fim
   * da linha — moldura sem destino, que a seção 8 do CLAUDE.md chama de
   * decoração.
   */
  const colunas = ajustes.mostrarContasAPagar ? '@2xl:grid-cols-3' : '@2xl:grid-cols-2'

  return (
    <div className={cn('grid gap-5', colunas)}>
      {/*
        Leva para a fila da organização, não para o próximo evento. O cartão soma
        as contas de TODAS as festas; mandar para uma delas respondia uma
        pergunta que o cartão não fez. Antes de /a-pagar existir não havia
        destino certo para este clique.
      */}
      {ajustes.mostrarContasAPagar ? (
        <Cartao rotulo="A pagar em aberto" icone={<IconeRecibo />} tom="rosa" href="/a-pagar">
          {contasEmAberto === 0 ? (
            <>
              <Numero>Nada em aberto</Numero>
              <Apoio>todos os custos lançados estão pagos</Apoio>
            </>
          ) : (
            <>
              <Numero>
                <Valor centavos={totalEmAberto} />
              </Numero>
              <Apoio>
                {plural(contasEmAberto, 'conta', 'contas')}
                {contasVencidas > 0 ? (
                  <>
                    ,{' '}
                    <span className="font-semibold text-critico">
                      {contasVencidas === 1 ? '1 vencida' : `${contasVencidas} vencidas`}
                    </span>
                  </>
                ) : null}
              </Apoio>
            </>
          )}
        </Cartao>
      ) : null}

      <Cartao rotulo="Próxima festa" icone={<IconeCalendario />} tom="violeta" href={destinoDoProximo}>
        {proximo ? (
          <>
            <Numero>
              {diasAteProximo === 0
                ? 'É hoje'
                : diasAteProximo === 1
                  ? 'Amanhã'
                  : `Em ${diasAteProximo} dias`}
            </Numero>
            <Apoio>
              {proximo.nome} · {formatarHora(proximo.dataInicio, timezone)} —{' '}
              {formatarHora(proximo.dataFim, timezone)}
            </Apoio>
          </>
        ) : (
          <>
            <Numero>Nada agendado</Numero>
            <Apoio>duplique a última festa e ajuste a data</Apoio>
          </>
        )}
      </Cartao>

      <Cartao rotulo="Para a próxima zerar" icone={<IconePessoas />} tom="lima" href={destinoDoProximo}>
        {equilibrio === null ? (
          <>
            <Numero>—</Numero>
            <Apoio>sem evento apurado para servir de base</Apoio>
          </>
        ) : equilibrio.viavel ? (
          <>
            {/*
              O número é a informação; a unidade fica menor ao lado. No mesmo
              tamanho, "109 pagantes" não cabia no cartão de um notebook e virava
              "109 pagan…" — cortando justo a palavra que diz o que é o número.
            */}
            <Numero className={acimaDaCapacidade ? 'text-critico' : 'text-apurado'}>
              {equilibrio.pagantesNecessarios.toLocaleString('pt-BR')}
              <span className="ml-1.5 font-sans text-sm font-medium text-tinta2">
                {equilibrio.pagantesNecessarios === 1 ? 'pagante' : 'pagantes'}
              </span>
            </Numero>
            <Apoio>
              {proximo?.capacidade
                ? `de ${proximo.capacidade.toLocaleString('pt-BR')} lugares`
                : 'sem capacidade cadastrada'}
              {ticketDeReferenciaCentavos
                ? ` · ticket médio ${formatarBRL(ticketDeReferenciaCentavos)}`
                : null}
              {acimaDaCapacidade ? <span className="text-critico"> — não cabe</span> : null}
            </Apoio>
          </>
        ) : (
          <>
            <Numero className="text-critico">Não fecha</Numero>
            <Apoio>{equilibrio.motivo}</Apoio>
          </>
        )}
      </Cartao>
    </div>
  )
}

const TONS_DO_ICONE = {
  rosa: 'border-[rgba(255,122,146,0.26)] bg-[rgba(255,122,146,0.12)] text-critico',
  violeta: 'border-[rgba(169,139,255,0.26)] bg-[rgba(169,139,255,0.12)] text-violeta',
  lima: 'border-[rgba(188,242,63,0.26)] bg-[rgba(188,242,63,0.12)] text-acento',
} as const

function Cartao({
  rotulo,
  icone,
  tom,
  href,
  children,
}: {
  rotulo: string
  icone: ReactNode
  tom: keyof typeof TONS_DO_ICONE
  href: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        'vidro group flex flex-col gap-4 rounded-[20px] px-5.5 py-5',
        'transition-[border-color] duration-[var(--dur-1)] hover:border-white/[0.16]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          <span
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-[11px] border [&>svg]:size-[18px]',
              TONS_DO_ICONE[tom],
            )}
          >
            {icone}
          </span>
          <span className="text-xs text-tinta3">{rotulo}</span>
        </span>
        <IconeChevron className="size-4 shrink-0 text-tinta3 transition-transform duration-[var(--dur-1)] group-hover:translate-x-0.5 group-hover:text-tinta2" />
      </span>
      <span className="flex min-w-0 flex-col gap-1.5">{children}</span>
    </Link>
  )
}

function Numero({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('cifra truncate text-2xl text-tinta-forte', className)}>{children}</span>
  )
}

function Apoio({ children }: { children: ReactNode }) {
  return <span className="truncate text-xs text-tinta3">{children}</span>
}
