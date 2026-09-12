'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { Valor } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeAlerta } from '@/components/ui/icones'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, mensagemDoErro } from '@/lib/http'
import { distanciaEmDias } from '@/lib/dates'
import { cn, plural } from '@/lib/ui'

/**
 * A fila de atenção: o que está errado agora e o que fazer a respeito.
 *
 * Não é uma lista de avisos — é uma lista de AÇÕES. Cada linha traz o botão que
 * resolve o problema ali mesmo, sem navegar. Numa ferramenta usada de
 * madrugada, cada clique economizado conta.
 *
 * Quando não há nada aqui, a seção some inteira. Um bloco "tudo certo!" ocupa
 * espaço permanente para dizer que não há informação.
 */
export type ItemDeAtencao =
  | {
      tipo: 'conta-vencida'
      id: string
      custoId: string
      descricao: string
      eventoId: string
      eventoNome: string
      valorCentavos: number
      dataVencimento: string
    }
  | {
      tipo: 'sem-apuracao'
      id: string
      eventoId: string
      eventoNome: string
    }

export function FilaDeAtencao({
  itens,
  hoje,
  podeEditar,
}: {
  itens: ItemDeAtencao[]
  hoje: string
  podeEditar: boolean
}) {
  const router = useRouter()
  const avisos = useAvisos()
  const [resolvidos, setResolvidos] = useState<Set<string>>(new Set())
  const [, iniciarTransicao] = useTransition()

  const visiveis = itens.filter((item) => !resolvidos.has(item.id))
  if (visiveis.length === 0) return null

  async function pagar(item: Extract<ItemDeAtencao, { tipo: 'conta-vencida' }>) {
    // Some da fila na hora. Se o servidor recusar, a linha volta e o aviso
    // explica — mesma política de reversão das grades.
    setResolvidos((atuais) => new Set(atuais).add(item.id))
    try {
      await atualizar(`/api/custos/${item.custoId}`, { statusPagamento: 'pago' })
      iniciarTransicao(() => router.refresh())
    } catch (erro) {
      setResolvidos((atuais) => {
        const proximos = new Set(atuais)
        proximos.delete(item.id)
        return proximos
      })
      avisos.falhou('não consegui marcar como pago', mensagemDoErro(erro))
    }
  }

  return (
    <section className="px-4 pb-6 sm:px-6">
      <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
        <header className="flex items-baseline gap-2 px-4 py-3">
          <h2 className="text-base font-semibold text-tinta">Precisa de atenção</h2>
          <span className="text-xs text-tinta3">
            {plural(visiveis.length, 'item', 'itens')}
          </span>
        </header>

        <ul className="border-t border-linha">
        {visiveis.map((item) => (
          <li
            key={item.id}
            className={cn(
              'grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2',
              'sm:grid-cols-[auto_1fr_auto]',
              'border-b border-linha-sutil px-4 py-3 last:border-0',
              'transition-colors duration-[var(--dur-1)] hover:bg-realce/50',
            )}
          >
            {/* O ícone carrega a gravidade: vermelho para o que já venceu,
                âmbar para o que só está pendente. Cor sem forma obrigaria a ler
                o texto para saber a diferença. */}
            <IconeAlerta
              className={cn(
                'size-4 shrink-0',
                item.tipo === 'conta-vencida' ? 'text-critico' : 'text-atencao',
              )}
            />

            {item.tipo === 'conta-vencida' ? (
              <>
                <span className="col-start-2 min-w-0">
                  <span className="block text-sm text-tinta">{item.descricao}</span>
                  <span className="block text-xs text-tinta3">
                    {item.eventoNome}
                    <span className="ml-2 text-critico">
                      venceu {distanciaEmDias(item.dataVencimento, hoje)}
                    </span>
                  </span>
                </span>
                {/* No celular valor e ação descem para uma segunda linha, em
                    vez de espremer o texto até virar reticências. */}
                <span className="col-start-2 flex items-center gap-3 sm:col-start-3 sm:justify-end">
                  <Valor centavos={item.valorCentavos} className="shrink-0 text-sm" />
                  <Botao
                    tamanho="sm"
                    variante="secundario"
                    disabled={!podeEditar}
                    onClick={() => void pagar(item)}
                  >
                    Pagar
                  </Botao>
                </span>
              </>
            ) : (
              <>
                <span className="col-start-2 min-w-0">
                  <span className="block text-sm text-tinta">
                    {item.eventoNome} ainda sem valores apurados
                  </span>
                  <span className="block text-xs text-tinta3">
                    o evento já aconteceu; preencha receitas e custos realizados
                  </span>
                </span>
                <span className="col-start-2 sm:col-start-3 sm:justify-self-end">
                  <Botao tamanho="sm" variante="secundario" comoFilho>
                    <Link href={`/eventos/${item.eventoId}`}>Apurar</Link>
                  </Botao>
                </span>
              </>
            )}
          </li>
        ))}
        </ul>
      </div>
    </section>
  )
}
