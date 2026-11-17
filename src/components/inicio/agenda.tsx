import Link from 'next/link'
import { Botao } from '@/components/ui/botao'
import { Etiqueta, Painel, Selo, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { IconeCalendario } from '@/components/ui/icones'
import { dataISODeInstante, formatarDataCurta, formatarHora } from '@/lib/dates'
import { cn } from '@/lib/ui'
import { TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import type { EventoNaLista } from '@/modules/eventos/types'

/**
 * A agenda: tabela sólida (dado para conferir não fica atrás de vidro).
 *
 * A coluna de horário mostra o INTERVALO, não só a data — festa de sexta termina
 * sábado de manhã, e a noite é um vão, não um ponto no calendário.
 *
 * O valor segue a regra 2 do design: violeta com "orçado" embaixo enquanto a
 * festa não foi apurada, lima depois. A linha de hoje ganha um véu lima e o
 * selo HOJE.
 *
 * No celular vira lista empilhada: rolagem lateral esconderia justamente a
 * coluna de valor.
 */
export function Agenda({
  eventos,
  timezone,
  hoje,
  podeEditar,
}: {
  eventos: EventoNaLista[]
  timezone: string
  /** Dia civil de hoje no fuso da organização. */
  hoje: string
  podeEditar: boolean
}) {
  return (
    <Painel
      titulo="Agenda"
      acao={
        <Link
          href="/eventos"
          className="text-xs font-semibold text-acento transition-[filter] hover:brightness-110"
        >
          Ver todos os eventos →
        </Link>
      }
    >
      {eventos.length === 0 ? (
        <Vazio
          icone={<IconeCalendario />}
          titulo="Nenhuma festa por aqui"
          descricao="Crie a primeira. Da segunda em diante, duplicar a anterior leva menos de um minuto."
          acao={
            podeEditar ? (
              <Botao variante="secundario" comoFilho>
                <Link href="/eventos?novo=1">Criar evento</Link>
              </Botao>
            ) : null
          }
        />
      ) : (
        <>
          <ul className="border-t border-linha @4xl:hidden">
            {eventos.map((evento) => {
              const ehHoje = dataISODeInstante(evento.dataInicio, timezone) === hoje
              return (
                <li key={evento.id} className="border-b border-linha-sutil last:border-0">
                  <Link
                    href={`/eventos/${evento.id}`}
                    className={cn(
                      'flex items-start gap-3 px-5 py-4 active:bg-realce',
                      ehHoje && 'bg-[rgba(188,242,63,0.045)]',
                    )}
                  >
                    <EmblemaDeEvento nome={evento.nome} cor={evento.cor} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-base font-medium text-tinta-forte">
                        {evento.nome}
                      </span>
                      <span className="num mt-0.5 block text-xs text-tinta3">
                        {formatarDataCurta(evento.dataInicio, timezone)} ·{' '}
                        {formatarHora(evento.dataInicio, timezone)} —{' '}
                        {formatarHora(evento.dataFim, timezone)}
                      </span>
                      <span className="mt-2 flex items-center gap-2">
                        <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                          {ROTULO_STATUS[evento.status]}
                        </Etiqueta>
                        {evento.custosPendentes > 0 ? (
                          <span className="text-xs font-medium text-atencao">
                            {evento.custosPendentes} a pagar
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <ValorDaLinha evento={evento} />
                  </Link>
                </li>
              )
            })}
          </ul>

          <div className="hidden overflow-x-auto @4xl:block">
            <table className="tabela-leitura w-full">
              <thead>
                <tr>
                  <th className="w-29 !pl-6">Data</th>
                  <th className="hidden @5xl:table-cell w-37">Horário</th>
                  <th>Evento</th>
                  <th className="w-33">Status</th>
                  <th className="w-26 text-right">Contas</th>
                  <th className="w-42 !pr-6 text-right">Valor</th>
                </tr>
              </thead>
              <tbody>
                {eventos.map((evento) => {
                  const ehHoje = dataISODeInstante(evento.dataInicio, timezone) === hoje
                  return (
                    <tr key={evento.id} className={cn(ehHoje && 'bg-[rgba(188,242,63,0.045)]')}>
                      <td className="!pl-6">
                        <span className="flex items-center gap-2">
                          <span className="num whitespace-nowrap text-sm font-medium text-tinta">
                            {formatarDataCurta(evento.dataInicio, timezone)}
                          </span>
                          {ehHoje ? <Selo tom="hoje">Hoje</Selo> : null}
                        </span>
                      </td>
                      <td className="hidden @5xl:table-cell num whitespace-nowrap text-xs text-tinta3">
                        {formatarHora(evento.dataInicio, timezone)} —{' '}
                        {formatarHora(evento.dataFim, timezone)}
                      </td>
                      <td className="max-w-0">
                        <Link
                          href={`/eventos/${evento.id}`}
                          className="flex min-w-0 items-center gap-3 rounded-[var(--raio)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
                        >
                          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} />
                          <span className="min-w-0">
                            <span
                              title={evento.nome}
                              className="block truncate text-base font-medium text-tinta-forte hover:underline"
                            >
                              {evento.nome}
                            </span>
                            {evento.localNome ? (
                              <span className="block truncate text-xs text-tinta3">
                                {evento.localNome}
                              </span>
                            ) : null}
                          </span>
                        </Link>
                      </td>
                      <td>
                        <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                          {ROTULO_STATUS[evento.status]}
                        </Etiqueta>
                      </td>
                      <td className="whitespace-nowrap text-right text-xs font-medium">
                        {evento.custosPendentes > 0 ? (
                          <span className="text-atencao">{evento.custosPendentes} a pagar</span>
                        ) : (
                          <span className="text-tinta3">—</span>
                        )}
                      </td>
                      <td className="!pr-6 text-right">
                        <ValorDaLinha evento={evento} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Painel>
  )
}

function ValorDaLinha({ evento }: { evento: EventoNaLista }) {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado
  return (
    <span className="flex shrink-0 flex-col items-end">
      <Valor
        centavos={cenario.resultado}
        lucro={evento.temRealizado}
        previsto={!evento.temRealizado}
        className="text-md font-semibold"
      />
      {!evento.temRealizado ? <span className="mt-0.5 text-2xs text-tinta3">previsto</span> : null}
    </span>
  )
}
