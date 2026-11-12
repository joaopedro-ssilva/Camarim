'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { AreaDeTexto, Campo, Entrada } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, criar, mensagemDoErro } from '@/lib/http'
import type { LocalVisivel } from '@/modules/locais/types'

/**
 * Criar e editar local: nome, capacidade, endereço e observação.
 *
 * Mora fora da lista de locais porque é aberto de DOIS lugares: o cadastro e o
 * formulário do evento ("Cadastrar local"). Quem está criando a primeira festa
 * não tem casa cadastrada nenhuma, e mandá-lo para Cadastros no meio do
 * formulário era perder o que ele já tinha digitado. Só o nome é obrigatório;
 * o resto se completa depois, no cadastro.
 *
 * Toda lista de locais em cache (`['locais', ...]`) é invalidada ao salvar,
 * e quem abriu recebe o local salvo em `aoSalvar` para já escolhê-lo.
 */
export function FormularioDeLocal({
  local,
  aoFechar,
  aoSalvar,
}: {
  local: LocalVisivel | null
  aoFechar: () => void
  aoSalvar: (salvo: LocalVisivel) => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [nome, setNome] = useState(local?.nome ?? '')
  const [capacidade, setCapacidade] = useState(local?.capacidade?.toString() ?? '')
  const [endereco, setEndereco] = useState(local?.endereco ?? '')
  const [observacoes, setObservacoes] = useState(local?.observacoes ?? '')
  const [erro, setErro] = useState<string | undefined>()

  const salvar = useMutation({
    mutationFn: () => {
      const dados = {
        nome: nome.trim(),
        capacidade: capacidade.trim() === '' ? null : Number(capacidade),
        endereco: endereco.trim() || null,
        observacoes: observacoes.trim() || null,
      }
      return local
        ? atualizar<LocalVisivel>(`/api/locais/${local.id}`, dados)
        : criar<LocalVisivel>('/api/locais', dados)
    },
    onSuccess: (salvo) => {
      void clienteDeQuery.invalidateQueries({ queryKey: ['locais'] })
      aoSalvar(salvo)
    },
    onError: (falha) => avisos.falhou('Não consegui salvar o local', mensagemDoErro(falha)),
  })

  function enviar() {
    if (!nome.trim()) {
      setErro('dê um nome ao local')
      return
    }
    salvar.mutate()
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={local ? 'Editar local' : 'Novo local'}
      descricao={local?.nome ?? 'A casa, o galpão, o clube'}
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={enviar}>
            Salvar local
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(evento) => {
          // O formulário de local abre POR CIMA do de evento: sem isto o Enter
          // daqui subiria e salvaria a festa no lugar do local.
          evento.preventDefault()
          evento.stopPropagation()
          enviar()
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Campo rotulo="Nome" erro={erro}>
            {(props) => (
              <Entrada
                {...props}
                autoFocus
                value={nome}
                onChange={(evento) => {
                  setNome(evento.target.value)
                  setErro(undefined)
                }}
                placeholder="Ex.: Galpão 7"
              />
            )}
          </Campo>
          <Campo rotulo="Capacidade" ajuda="Sugere a do evento.">
            {(props) => (
              <Entrada
                {...props}
                type="number"
                inputMode="numeric"
                min={0}
                value={capacidade}
                onChange={(evento) => setCapacidade(evento.target.value)}
                className="num text-right"
              />
            )}
          </Campo>
        </div>
        <Campo rotulo="Endereço">
          {(props) => (
            <Entrada
              {...props}
              value={endereco}
              onChange={(evento) => setEndereco(evento.target.value)}
              placeholder="Rua, número — bairro, cidade"
            />
          )}
        </Campo>
        <Campo rotulo="Observação" detalhe="alvará, horário limite, carga e descarga">
          {(props) => (
            <AreaDeTexto
              {...props}
              value={observacoes}
              onChange={(evento) => setObservacoes(evento.target.value)}
              placeholder="Som tem que parar às 23h por alvará. Carga pela lateral até 22h."
            />
          )}
        </Campo>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
