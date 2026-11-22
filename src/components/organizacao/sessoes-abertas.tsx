'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Etiqueta, Painel } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { formatarDataHora } from '@/lib/dates'
import { buscar, mensagemDoErro, remover } from '@/lib/http'
import type { SessaoVisivel } from '@/lib/sessoes'

const CHAVE = ['conta', 'sessoes'] as const
const LIMITE = 6

/**
 * Onde a conta está aberta. Para o celular esquecido no camarim: reconhece pelo
 * navegador e pela data, e encerra daqui. Otimista, como o resto do sistema.
 */
export function SessoesAbertas({ inicial, timezone }: { inicial: SessaoVisivel[]; timezone: string }) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const { data: sessoes = inicial } = useQuery({
    queryKey: CHAVE,
    queryFn: () => buscar<SessaoVisivel[]>('/api/conta/sessoes'),
    initialData: inicial,
  })
  const outras = sessoes.filter((sessao) => !sessao.atual)
  const [verTodas, setVerTodas] = useState(false)
  // Cada login é uma sessão de 30 dias: quem entra muito acumula dezenas.
  const visiveis = verTodas ? sessoes : sessoes.slice(0, LIMITE)

  const encerrar = useMutation({
    mutationFn: (id: string | 'outras') =>
      remover(id === 'outras' ? '/api/conta/sessoes' : `/api/conta/sessoes/${id}`),
    onMutate: async (id) => {
      await clienteDeQuery.cancelQueries({ queryKey: CHAVE })
      const antes = clienteDeQuery.getQueryData<SessaoVisivel[]>(CHAVE)
      clienteDeQuery.setQueryData<SessaoVisivel[]>(CHAVE, (atual) =>
        atual?.filter((sessao) => (id === 'outras' ? sessao.atual : sessao.id !== id)),
      )
      return { antes }
    },
    onSuccess: () =>
      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Aparelho desconectado',
        detalhe: 'Ele sai da conta em até 5 minutos.',
      }),
    onError: (falha, _id, contexto) => {
      if (contexto?.antes) clienteDeQuery.setQueryData(CHAVE, contexto.antes)
      avisos.falhou('Não consegui desconectar', mensagemDoErro(falha))
    },
  })

  return (
    <Painel
      titulo="Aparelhos conectados"
      apoio="Onde a sua conta está aberta agora."
      acao={
        outras.length > 1 ? (
          <Botao variante="fantasma" tamanho="sm" onClick={() => encerrar.mutate('outras')}>
            Sair dos outros
          </Botao>
        ) : null
      }
    >
      <ul className="border-t border-linha">
        {visiveis.map((sessao) => (
          <li key={sessao.id} className="flex items-center gap-3 border-b border-linha-sutil px-6 py-3.5 last:border-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-tinta-forte">{sessao.aparelho}</span>
              <span className="block truncate text-xs text-tinta3">
                entrou em {formatarDataHora(new Date(sessao.entrouEm), timezone)}
              </span>
            </span>
            {sessao.atual ? (
              <Etiqueta tom="acento" comPonto>
                Este aparelho
              </Etiqueta>
            ) : (
              <Botao variante="secundario" tamanho="xs" onClick={() => encerrar.mutate(sessao.id)}>
                Desconectar
              </Botao>
            )}
          </li>
        ))}
      </ul>
      {sessoes.length > LIMITE && !verTodas ? (
        <div className="border-t border-linha px-6 py-3">
          <Botao variante="fantasma" tamanho="sm" onClick={() => setVerTodas(true)}>
            Ver todos os {sessoes.length} aparelhos
          </Botao>
        </div>
      ) : null}
    </Painel>
  )
}
