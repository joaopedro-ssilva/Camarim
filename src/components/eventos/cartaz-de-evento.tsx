'use client'

import Link from 'next/link'
import { Valor } from '@/components/ui/basicos'
import { ArteDoCartaz, DESTAQUE_DO_CARTAZ, linhasDoTitulo } from '@/components/ui/cartaz'
import { IconeCamera } from '@/components/ui/icones'
import { corDeIdentidade } from '@/lib/cores'
import {
  dataISODeInstante,
  diaDaSemana,
  formatarHora,
  partesNoTimezone,
  type DataISO,
} from '@/lib/dates'
import { formatarPercentual } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import { APURADO, PREVISTO } from '@/modules/relatorios/domain/cenario'
import type { EventoNaLista } from '@/modules/eventos/types'

const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']
const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']

/**
 * O selo de situação por cima da arte. A arte é escura nos dois temas, então
 * as cores são as do escuro, fixas — a mesma lógica do `TOM_STATUS`, com
 * borda a meia-força para o selo não virar botão.
 */
const SELO_DO_STATUS: Record<StatusEvento, string> = {
  rascunho: 'text-[#b8b3ce] border-[rgba(184,179,206,0.45)]',
  planejado: 'text-[#ffc24b] border-[rgba(255,194,75,0.5)]',
  confirmado: 'text-[#a98bff] border-[rgba(169,139,255,0.5)]',
  realizado: 'text-[#bcf23f] border-[rgba(188,242,63,0.5)]',
  cancelado: 'text-[#ff7a92] border-[rgba(255,122,146,0.5)]',
}

/**
 * Um evento como cartaz (design system, tela Eventos · cartaz).
 *
 * O cartão inteiro leva ao evento pelo padrão de link esticado: o `::after` do
 * título cobre o card, e só o botão de foto fica por cima dele. Link em volta
 * de tudo seria botão dentro de link, que o HTML não permite.
 *
 * O pé do cartão segue as regras de cor: ORÇADO em violeta, APURADO em lima,
 * prejuízo em rosa — e cancelado sai das somas, então o número apaga.
 */
export function CartazDeEvento({
  evento,
  timezone,
  hoje,
  foto,
  podeEditar,
  aoPedirFoto,
  aoRemoverFoto,
  enviandoFoto = false,
}: {
  evento: EventoNaLista
  timezone: string
  hoje: DataISO
  /** A foto a mostrar: a gravada, ou a prévia local enquanto o envio não volta. */
  foto: string | null
  podeEditar: boolean
  aoPedirFoto: () => void
  /** Só quando há foto GRAVADA: tirar a prévia de um envio em curso não faz sentido. */
  aoRemoverFoto?: () => void
  enviandoFoto?: boolean
}) {
  const dia = dataISODeInstante(evento.dataInicio, timezone)
  const ehHoje = dia === hoje
  const passou = dia < hoje
  const cancelado = evento.status === 'cancelado'
  const partes = partesNoTimezone(evento.dataInicio, timezone)
  const cor = corDeIdentidade(evento.cor, evento.nome)
  const [serie, edicao] = linhasDoTitulo(evento.nome)

  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
  const estado = cancelado ? 'apagado' : evento.temRealizado ? 'apurado' : 'orcado'

  const horario = ehHoje
    ? `${formatarHora(evento.dataInicio, timezone)} → ${formatarHora(evento.dataFim, timezone)}`
    : formatarHora(evento.dataInicio, timezone)

  const margem =
    cenario.receitaBruta === 0 ? 'sem receita' : `margem ${formatarPercentual(cenario.margemBps, 1)}`
  const pagantes = evento.publicoPagante ?? 0

  return (
    <article
      className={cn(
        'desenho-sob-demanda solido group/cartaz relative flex flex-col overflow-hidden rounded-[20px]',
        'transition-transform duration-[var(--dur-2)] ease-[var(--ease-padrao)] hover:-translate-y-0.5',
        ehHoje
          ? 'border-[rgba(188,242,63,0.55)] shadow-[0_0_0_1px_rgba(188,242,63,0.22),0_26px_60px_-26px_rgba(188,242,63,0.5)]'
          : 'shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_18px_40px_-26px_rgba(0,0,0,0.8)]',
      )}
    >
      <div className="grid h-43 shrink-0">
        {foto ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou WebP já recomprimido no servidor (lib/imagem.ts): o otimizador do next/image só gastaria cota. */}
            <img
              src={foto}
              alt=""
              className={cn(
                'relative size-full object-cover [grid-area:1/1] transition-opacity duration-[var(--dur-2)]',
                enviandoFoto && 'opacity-60',
              )}
            />
            <span
              aria-hidden
              className="relative [grid-area:1/1]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(11,10,17,0.30) 0%, rgba(11,10,17,0) 32%, rgba(11,10,17,0) 55%, var(--fundo-elevado) 100%)',
              }}
            />
          </>
        ) : (
          <ArteDoCartaz cor={cor} semente={evento.id} apagada={cancelado} />
        )}

        {podeEditar ? (
          <span className="pointer-events-none relative z-10 flex items-center justify-center opacity-0 transition-opacity duration-[var(--dur-1)] [grid-area:1/1] group-focus-within/cartaz:opacity-100 group-hover/cartaz:opacity-100">
            <button
              type="button"
              onClick={aoPedirFoto}
              tabIndex={-1}
              className="pointer-events-none inline-flex h-9 items-center gap-2 rounded-[11px] group-hover/cartaz:pointer-events-auto border border-white/25 bg-[linear-gradient(180deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.06)_100%)] px-3.5 text-xs font-semibold text-[#f6f5fa] shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_20px_-8px_rgba(0,0,0,0.6)] backdrop-blur-[14px]"
            >
              <IconeCamera className="size-4" />
              {enviandoFoto ? 'Enviando…' : foto ? 'Trocar foto' : 'Adicionar foto'}
            </button>
            {aoRemoverFoto && !enviandoFoto ? (
              <button
                type="button"
                onClick={aoRemoverFoto}
                tabIndex={-1}
                className="pointer-events-none ml-2 inline-flex h-9 items-center rounded-[11px] group-hover/cartaz:pointer-events-auto border border-white/25 bg-[rgba(11,10,17,0.55)] px-3 text-xs font-semibold text-[#f6f5fa] backdrop-blur-[14px]"
              >
                Remover
              </button>
            ) : null}
          </span>
        ) : null}

        <div className="pointer-events-none relative flex flex-col justify-between p-3 [grid-area:1/1]">
          <div className="flex items-start justify-between gap-2">
            <span
              className={cn(
                'vidro-sobre-arte flex min-w-11.5 flex-col items-center gap-px rounded-[12px] px-2 pb-1.5 pt-1.75',
                ehHoje &&
                  'border-[rgba(188,242,63,0.55)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_18px_rgba(188,242,63,0.35)]',
              )}
            >
              <span
                className={cn(
                  'cartaz-miudo font-bold',
                  ehHoje ? 'text-[#bcf23f]' : 'text-[#e4e1ee]',
                )}
              >
                {ehHoje ? 'HOJE' : DIAS[diaDaSemana(dia)]}
              </span>
              <span className="cartaz cartaz-grande num text-[#f6f5fa]">
                {String(partes.dia).padStart(2, '0')}
              </span>
              <span className="cartaz-miudo font-semibold text-[#b8b3ce]">
                {MESES[partes.mes - 1]}
              </span>
            </span>

            <span
              className={cn(
                'vidro-sobre-arte inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.25 text-2xs font-semibold tracking-[0.04em]',
                SELO_DO_STATUS[evento.status],
              )}
            >
              <span aria-hidden className="size-1.25 rounded-full bg-current" />
              {ROTULO_STATUS[evento.status]}
            </span>
          </div>

          {podeEditar ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={aoPedirFoto}
                aria-label={`${foto ? 'Trocar' : 'Adicionar'} foto de ${evento.nome}`}
                className="vidro-sobre-arte pointer-events-auto relative z-10 grid size-8.5 place-items-center rounded-[10px] transition-opacity duration-[var(--dur-1)] group-hover/cartaz:opacity-0"
              >
                <IconeCamera className="size-4" />
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-2.5 px-4 pb-4 pt-2.5">
        <span className="cartaz cartaz-meta truncate text-tinta3">
          {evento.localNome ? `${evento.localNome} · ` : ''}
          {horario}
        </span>

        <h3 className={cn('cartaz cartaz-titulo', cancelado ? 'text-tinta2' : 'text-tinta-forte')}>
          <Link
            href={`/eventos/${evento.id}`}
            className="outline-none after:absolute after:inset-0 after:rounded-[20px] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-foco"
          >
            {serie}
            {edicao ? (
              <span className={cn('block', cancelado ? 'text-tinta3' : DESTAQUE_DO_CARTAZ[cor])}>
                {edicao}
              </span>
            ) : null}
          </Link>
        </h3>

        <div className="mt-0.5 flex items-baseline gap-2.5 border-t border-dotted border-linha-forte pt-2.5">
          <span
            className={cn(
              'rotulo',
              estado === 'apurado' && '!text-acento',
              estado === 'orcado' && '!text-[var(--valor-previsto)]',
            )}
          >
            {estado === 'apagado' ? 'Fora das somas' : estado === 'apurado' ? APURADO : PREVISTO}
          </span>
          <Valor
            centavos={cenario.resultado}
            lucro={estado === 'apurado'}
            previsto={estado === 'orcado'}
            className={cn(
              'cartaz cartaz-valor ml-auto',
              estado === 'apagado' && '!text-tinta3',
              estado === 'orcado' && cenario.resultado === 0 && 'text-[var(--valor-previsto)]',
            )}
          />
        </div>

        <div className="num flex items-center justify-between gap-2.5 text-xs text-tinta3">
          <span>{passou && !evento.temRealizado && !cancelado ? 'aguarda apuração' : margem}</span>
          {evento.temRealizado && pagantes > 0 ? (
            <span>{plural(pagantes, 'pagante', 'pagantes')}</span>
          ) : !evento.temRealizado && evento.custosPendentes > 0 ? (
            <span className="text-atencao">{evento.custosPendentes} a pagar</span>
          ) : null}
        </div>
      </div>
    </article>
  )
}
