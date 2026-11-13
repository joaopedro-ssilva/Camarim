'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Botao } from '@/components/ui/botao'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Modal } from '@/components/ui/modal'
import { CampoDeBusca, ControleSegmentado } from '@/components/ui/segmentado'
import { formatarDataCurta } from '@/lib/dates'
import { buscar, mensagemDoErro, substituir } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn } from '@/lib/ui'
import { ROTULO_PAPEL_NO_EVENTO, type PapelNoEvento } from '@/modules/organizacao/schema'
import type { EventoParaAcesso, MembroVisivel } from '@/modules/organizacao/types'

type Escolha = PapelNoEvento | 'nenhum'

const OPCOES = [
  { valor: 'nenhum', rotulo: 'Sem acesso' },
  { valor: 'leitor', rotulo: ROTULO_PAPEL_NO_EVENTO.leitor },
  { valor: 'editor', rotulo: ROTULO_PAPEL_NO_EVENTO.editor },
] as const

/**
 * Quais eventos esta pessoa vê, e como (src/db/sql/acesso.sql).
 *
 * Cada troca salva na hora, linha a linha e otimista, como célula de grade: não
 * há "Salvar" no fim porque não há o que esquecer de salvar. A lista é a
 * primeira busca de um dado ainda não carregado — a única espera que a seção 7
 * do CLAUDE.md admite.
 */
export function AcessoPorEvento({
  membro,
  aoFechar,
}: {
  membro: MembroVisivel
  aoFechar: () => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [busca, setBusca] = useState('')
  const chave = chaves.eventosDoMembro(membro.id)

  const { data: eventos, isPending, error } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<EventoParaAcesso[]>(`/api/equipe/${membro.id}/eventos`),
  })

  const mudar = useMutation({
    mutationFn: ({ eventoId, papel }: { eventoId: string; papel: PapelNoEvento | null }) =>
      substituir(`/api/equipe/${membro.id}/eventos/${eventoId}`, { papel }),
    onMutate: async ({ eventoId, papel }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const antes = clienteDeQuery.getQueryData<EventoParaAcesso[]>(chave)
      clienteDeQuery.setQueryData<EventoParaAcesso[]>(chave, (atuais) =>
        atuais?.map((evento) => (evento.id === eventoId ? { ...evento, papel } : evento)),
      )
      return { antes }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.antes) clienteDeQuery.setQueryData(chave, contexto.antes)
      avisos.falhou('Não consegui mudar o acesso', mensagemDoErro(erro))
    },
    // A contagem "vê N eventos" na lista da equipe.
    onSettled: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.membros(), exact: true }),
  })

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    if (!eventos) return []
    return termo ? eventos.filter((evento) => evento.nome.toLocaleLowerCase('pt-BR').includes(termo)) : eventos
  }, [eventos, busca])

  const liberados = eventos?.filter((evento) => evento.papel !== null).length ?? 0
  const primeiroNome = membro.nome.split(' ')[0] ?? membro.nome

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={`Eventos de ${primeiroNome}`}
      descricao={`${primeiroNome} só vê os eventos liberados aqui. Como editor, lança e muda custos, receitas e divulgação; como visualizador, só lê.`}
      largura="largo"
      rodape={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-xs text-tinta3">
            {liberados === 1 ? '1 evento liberado' : `${liberados} eventos liberados`}
          </span>
          <Botao variante="secundario" onClick={aoFechar}>
            Pronto
          </Botao>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <CampoDeBusca valor={busca} aoMudar={setBusca} placeholder="Buscar evento" rotulo="Buscar evento" />
        {isPending ? (
          <p className="py-6 text-center text-sm text-tinta3">Carregando os eventos…</p>
        ) : error ? (
          <p role="alert" className="py-6 text-center text-sm text-critico">
            {mensagemDoErro(error)}
          </p>
        ) : visiveis.length === 0 ? (
          <p className="py-6 text-center text-sm text-tinta3">
            {busca ? 'Nenhum evento com esse nome.' : 'A produtora ainda não tem eventos para liberar.'}
          </p>
        ) : (
          <ul className="flex flex-col">
            {visiveis.map((evento) => (
              <li
                key={evento.id}
                className="flex flex-wrap items-center gap-3 border-b border-linha-sutil py-3 last:border-b-0"
              >
                {/* Sem acesso fica apagado: o olho acha os liberados sem ler a fila de botões. */}
                <EmblemaDeEvento
                  nome={evento.nome}
                  cor={evento.cor}
                  className={evento.papel === null ? 'opacity-45' : undefined}
                />
                <span className={cn('min-w-0 flex-1 basis-40', evento.papel === null && 'opacity-60')}>
                  <span className="block truncate text-sm font-semibold text-tinta-forte">{evento.nome}</span>
                  <span className="block text-xs text-tinta3">{formatarDataCurta(evento.dia)}</span>
                </span>
                <ControleSegmentado<Escolha>
                  rotulo={`Acesso a ${evento.nome}`}
                  tamanho="sm"
                  opcoes={OPCOES}
                  valor={evento.papel ?? 'nenhum'}
                  aoMudar={(escolha) =>
                    mudar.mutate({ eventoId: evento.id, papel: escolha === 'nenhum' ? null : escolha })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  )
}
