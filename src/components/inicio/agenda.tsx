import Link from 'next/link'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import { IconeChevron } from '@/components/ui/icones'
import { formatarDataCurta, formatarHora } from '@/lib/dates'
import { cn } from '@/lib/ui'
import { TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import type { EventoNaLista } from '@/modules/eventos/types'

/**
 * A agenda.
 *
 * Tabela de verdade, com cabeçalho de coluna: em dado tabular o cabeçalho não é
 * enfeite, é o que diz ao olho onde cada valor começa. Sem ele, "13.170,08"
 * sozinho na direita não informa se é receita, custo ou resultado.
 *
 * A coluna de horário mostra o INTERVALO, não só a data. Festa de sexta termina
 * sábado de manhã, e é esse formato que distingue este produto de qualquer
 * agenda genérica — a noite é um vão, não um ponto no calendário.
 *
 * Sem borda em célula: só uma régua fina entre linhas. Grade fechada em tabela
 * densa cria ruído visual que compete com o número.
 *
 * Distribuição de largura: as colunas de metadado usam `w-px whitespace-nowrap`
 * para encolher até o conteúdo, e só a coluna EVENTO recebe `w-full`. É o que
 * garante que o nome — o dado mais importante da linha — seja o último a ser
 * cortado, e não o primeiro.
 */
export function Agenda({
  eventos,
  timezone,
  podeEditar,
}: {
  eventos: EventoNaLista[]
  timezone: string
  podeEditar: boolean
}) {
  return (
    <section className="px-4 pb-4 sm:px-6">
      <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
        <header className="flex items-baseline justify-between gap-3 px-4 py-3">
          <h2 className="text-base font-semibold text-tinta">Agenda</h2>
          <Link
            href="/eventos"
            className={cn(
              'group inline-flex items-center gap-1 text-xs text-tinta3',
              'transition-colors duration-[var(--dur-1)] hover:text-tinta',
            )}
          >
            Ver todos os eventos
            <IconeChevron className="size-3.5 transition-transform duration-[var(--dur-1)] group-hover:translate-x-0.5" />
          </Link>
        </header>

        {eventos.length === 0 ? (
          <Vazio
            titulo="Nenhum evento por aqui"
            descricao="Crie o primeiro. Do segundo em diante, duplicar o anterior leva menos de um minuto."
            acao={
              podeEditar ? (
                <Botao variante="primario" comoFilho>
                  <Link href="/eventos">Ir para eventos</Link>
                </Botao>
              ) : null
            }
          />
        ) : (
          <>
            {/*
             * No celular, a tabela vira lista empilhada — não uma tabela com
             * rolagem lateral. Rolagem horizontal esconderia justamente a
             * coluna de valor, que é o número pelo qual a tela existe. São duas
             * interfaces para o mesmo dado, como a seção 9 exige das grades.
             */}
            <ul className="md:hidden">
              {eventos.map((evento) => {
                const cenario = evento.temRealizado ? evento.realizado : evento.orcado
                return (
                  <li key={evento.id} className="border-b border-linha-sutil last:border-0">
                    <Link
                      href={`/eventos/${evento.id}`}
                      className="block px-4 py-3 transition-colors duration-[var(--dur-1)] active:bg-realce"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-tinta">{evento.nome}</span>
                          <span className="num mt-0.5 block text-xs text-tinta3">
                            {formatarDataCurta(evento.dataInicio, timezone)}
                            <span className="mx-1.5 text-tinta3/50">|</span>
                            {formatarHora(evento.dataInicio, timezone)}
                            <span aria-hidden className="mx-1 text-tinta3/60">
                              —
                            </span>
                            {formatarHora(evento.dataFim, timezone)}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <Valor centavos={cenario.resultado} className="text-sm" />
                          {!evento.temRealizado ? (
                            <span className="block text-2xs text-tinta3">orçado</span>
                          ) : null}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                          {ROTULO_STATUS[evento.status]}
                        </Etiqueta>
                        {evento.custosPendentes > 0 ? (
                          <span className="text-xs text-atencao">
                            {evento.custosPendentes} a pagar
                          </span>
                        ) : null}
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ul>

            <table className="linhas-alternadas hidden w-full border-collapse md:table">
              <thead>
                <tr className="border-y border-linha bg-afundado text-2xs uppercase tracking-[0.11em] text-tinta3">
                  <th className="w-px whitespace-nowrap px-4 py-2 text-left font-medium">Data</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-left font-medium">Horário</th>
                  <th className="w-full px-3 py-2 text-left font-medium">Evento</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-left font-medium">Status</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-left font-medium">Contas</th>
                  <th className="w-px whitespace-nowrap px-4 py-2 text-right font-medium">Valor</th>
                  <th className="w-9" />
                </tr>
              </thead>
              <tbody>
                {eventos.map((evento) => {
                  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
                  return (
                    <tr
                      key={evento.id}
                      className={cn(
                        'group border-b border-linha-sutil last:border-0',
                        'transition-colors duration-[var(--dur-1)] hover:bg-realce/70',
                      )}
                    >
                      <td className="num whitespace-nowrap px-4 py-2.5 text-sm text-tinta2">
                        <Link
                          href={`/eventos/${evento.id}`}
                          className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
                        >
                          {formatarDataCurta(evento.dataInicio, timezone)}
                        </Link>
                      </td>
                      <td className="num whitespace-nowrap px-3 py-2.5 text-sm text-tinta3">
                        {formatarHora(evento.dataInicio, timezone)}
                        <span aria-hidden className="mx-1 text-tinta3/60">
                          —
                        </span>
                        {formatarHora(evento.dataFim, timezone)}
                      </td>
                      <td className="px-3 py-2.5">
                        <Link
                          href={`/eventos/${evento.id}`}
                          className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
                        >
                          <EmblemaDeEvento
                            nome={evento.nome}
                            cor={evento.cor}
                            tamanho="pequeno"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-sm text-tinta">{evento.nome}</span>
                            {evento.localNome ? (
                              <span className="block truncate text-xs text-tinta3">
                                {evento.localNome}
                              </span>
                            ) : null}
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                          {ROTULO_STATUS[evento.status]}
                        </Etiqueta>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-sm">
                        {evento.custosPendentes > 0 ? (
                          <span className="text-atencao">
                            {evento.custosPendentes} a pagar
                          </span>
                        ) : (
                          <span className="text-tinta3">—</span>
                        )}
                      </td>
                      <td className="coluna-valor whitespace-nowrap px-4 py-2.5 text-right">
                        <Valor centavos={cenario.resultado} className="text-sm" />
                        {!evento.temRealizado ? (
                          <span className="block text-2xs text-tinta3">orçado</span>
                        ) : null}
                      </td>
                      <td className="pr-3">
                        <Link
                          href={`/eventos/${evento.id}`}
                          aria-label={`Abrir ${evento.nome}`}
                          className="grid size-7 place-items-center rounded-[var(--raio)] text-tinta3 opacity-0 transition-opacity duration-[var(--dur-1)] hover:bg-realce hover:text-tinta group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foco"
                        >
                          <IconeChevron className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}
      </div>
    </section>
  )
}
