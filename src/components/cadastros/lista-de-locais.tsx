'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Entrada } from '@/components/ui/campo'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover } from '@/lib/http'
import { cn, plural } from '@/lib/ui'
import type { LocalVisivel } from '@/modules/locais/types'

/**
 * Cadastro de locais: onde as festas acontecem.
 *
 * ## Por que virou cadastro
 *
 * O local era texto livre no evento, com o próprio formulário dizendo "não vira
 * cadastro". Na prática a mesma casa se repete em dezenas de eventos: redigitar
 * contraria o valor central do produto, e "Galpão 7", "Galpão 07" e "galpao 7"
 * viravam três lugares diferentes para qualquer agrupamento futuro.
 *
 * ## Por que cartão e não linha
 *
 * Ao contrário de categorias e canais, que são só um nome, um local tem nome,
 * endereço, capacidade e observação. Endereço não cabe numa linha de lista sem
 * cortar — e é justamente o campo que o produtor abre a tela para copiar e
 * mandar no WhatsApp.
 *
 * Tudo grava ao SAIR do campo, nunca a cada tecla: digitar um endereço
 * dispararia vinte PATCH.
 */
export function ListaDeLocais({
  inicial,
  podeEditar,
}: {
  inicial: LocalVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [novo, setNovo] = useState('')

  const { data: locais = inicial } = useQuery({
    queryKey: ['locais', 'todos'],
    queryFn: () => buscar<LocalVisivel[]>('/api/locais?incluirInativos=true'),
    initialData: inicial,
  })

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: ['locais'] })
  }

  const adicionar = useMutation({
    mutationFn: (nome: string) => criar<LocalVisivel>('/api/locais', { nome }),
    onSuccess: () => {
      setNovo('')
      invalidar()
    },
    onError: (erro) => avisos.falhou('não consegui criar', mensagemDoErro(erro)),
  })

  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: Record<string, unknown> }) =>
      atualizar<LocalVisivel>(`/api/locais/${id}`, mudanca),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluido: boolean; desativado: boolean }>(`/api/locais/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativado) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'local desativado',
          detalhe:
            'ele acontece em eventos já cadastrados, então saiu da lista de seleção mas continua no histórico.',
        })
      }
    },
    onError: (erro) => avisos.falhou('não consegui excluir', mensagemDoErro(erro)),
  })

  return (
    <>
      <CabecalhoDePagina
        titulo="Locais"
        apoio={`${plural(locais.length, 'local', 'locais')} · reusados em todo evento`}
      />

      {locais.length === 0 ? (
        <Vazio
          titulo="Nenhum local cadastrado"
          descricao="Cadastre a casa, o galpão, o clube. O endereço fica junto, e a capacidade preenche a do evento sozinha."
        />
      ) : (
        <ul className="flex flex-col gap-2 p-3 sm:p-4">
          {locais.map((local) => (
            <li
              key={local.id}
              className={cn(
                'group flex flex-col gap-2 rounded-[var(--raio-grande)] border border-linha bg-elevado p-3',
                !local.ativo && 'opacity-60',
              )}
            >
              <div className="flex flex-wrap items-start gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-2xs text-tinta3">Nome</span>
                  <Entrada
                    key={`n-${local.id}-${local.nome}`}
                    defaultValue={local.nome}
                    disabled={!podeEditar}
                    aria-label={`Nome do local ${local.nome}`}
                    onBlur={(evento) => {
                      const valor = evento.target.value.trim()
                      if (valor && valor !== local.nome) {
                        editar.mutate({ id: local.id, mudanca: { nome: valor } })
                      }
                    }}
                    className="h-8 text-sm"
                  />
                </label>

                <label className="flex w-full flex-col gap-1 sm:w-32">
                  <span className="text-2xs text-tinta3">Capacidade</span>
                  <Entrada
                    key={`c-${local.id}-${local.capacidade ?? ''}`}
                    defaultValue={local.capacidade === null ? '' : String(local.capacidade)}
                    disabled={!podeEditar}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    aria-label={`Capacidade de ${local.nome}`}
                    onBlur={(evento) => {
                      const bruto = evento.target.value.trim()
                      const valor = bruto === '' ? null : Number(bruto)
                      if (valor !== local.capacidade) {
                        editar.mutate({ id: local.id, mudanca: { capacidade: valor } })
                      }
                    }}
                    className="num h-8 text-right text-sm"
                  />
                </label>

                <span className="flex items-center gap-2 self-end pb-1">
                  {local.emUso > 0 ? (
                    <span className="num whitespace-nowrap text-2xs text-tinta3">
                      {plural(local.emUso, 'evento', 'eventos')}
                    </span>
                  ) : null}
                  {!local.ativo ? <Etiqueta tom="apagado">inativo</Etiqueta> : null}
                  {podeEditar ? (
                    <button
                      type="button"
                      onClick={() => excluir.mutate(local.id)}
                      aria-label={`Excluir ${local.nome}`}
                      className="alvo-de-toque px-1 text-tinta3 opacity-0 hover:text-negativo group-hover:opacity-100 focus:opacity-100"
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-2xs text-tinta3">Endereço</span>
                <Entrada
                  key={`e-${local.id}-${local.endereco ?? ''}`}
                  defaultValue={local.endereco ?? ''}
                  disabled={!podeEditar}
                  placeholder="Rua, número — bairro, cidade"
                  aria-label={`Endereço de ${local.nome}`}
                  onBlur={(evento) => {
                    const valor = evento.target.value.trim()
                    if (valor !== (local.endereco ?? '')) {
                      editar.mutate({ id: local.id, mudanca: { endereco: valor || null } })
                    }
                  }}
                  className="h-8 text-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-2xs text-tinta3">
                  Observação — alvará, horário limite, carga e descarga
                </span>
                <textarea
                  key={`o-${local.id}-${local.observacoes ?? ''}`}
                  defaultValue={local.observacoes ?? ''}
                  disabled={!podeEditar}
                  rows={2}
                  aria-label={`Observação de ${local.nome}`}
                  placeholder="Som tem que parar às 23h por alvará. Carga pela lateral até 22h."
                  onBlur={(evento) => {
                    const valor = evento.target.value.trim()
                    if (valor !== (local.observacoes ?? '')) {
                      editar.mutate({ id: local.id, mudanca: { observacoes: valor || null } })
                    }
                  }}
                  className={cn(
                    'w-full resize-y rounded-[var(--raio)] border border-linha bg-fundo px-2.5 py-1.5',
                    'text-sm text-tinta outline-none placeholder:text-tinta3/60',
                    'focus:border-acento disabled:opacity-60',
                  )}
                />
              </label>
            </li>
          ))}
        </ul>
      )}

      {podeEditar ? (
        <form
          className="flex items-center gap-2 border-t border-linha p-3 sm:p-4"
          onSubmit={(evento) => {
            evento.preventDefault()
            const nome = novo.trim()
            if (nome) adicionar.mutate(nome)
          }}
        >
          <Entrada
            value={novo}
            onChange={(evento) => setNovo(evento.target.value)}
            placeholder="Novo local"
            aria-label="Nome do novo local"
            className="h-9 max-w-sm text-sm"
          />
          <Botao variante="secundario" carregando={adicionar.isPending}>
            Adicionar
          </Botao>
        </form>
      ) : null}
    </>
  )
}
