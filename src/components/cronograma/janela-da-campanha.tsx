'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, criar, ErroDeRequisicao, mensagemDoErro } from '@/lib/http'
import { somarDias, type DataISO } from '@/lib/dates'
import { chaves } from '@/lib/query'
import type { CampanhaVisivel } from '@/modules/cronograma/types'

/** Quantos dias antes da festa a divulgação costuma começar. */
const DIAS_DE_ANTECEDENCIA = 14

/**
 * A janela da campanha.
 *
 * Quando não existe campanha, os campos já vêm sugeridos: duas semanas antes da
 * festa até o dia dela. É o ritmo mais comum de divulgação de casa noturna, e
 * um formulário que abre vazio obriga o usuário a inventar duas datas antes de
 * ver qualquer coisa na tela.
 */
export function JanelaDaCampanha({
  aberto,
  aoFechar,
  eventoId,
  campanha,
  diaDoEvento,
}: {
  aberto: boolean
  aoFechar: () => void
  eventoId: string
  /** null = ainda não existe campanha para este evento. */
  campanha: CampanhaVisivel | null
  diaDoEvento: DataISO
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [nome, setNome] = useState(campanha?.nome ?? '')
  const [inicio, setInicio] = useState<string>(
    campanha?.dataInicio ?? somarDias(diaDoEvento, -DIAS_DE_ANTECEDENCIA),
  )
  const [fim, setFim] = useState<string>(campanha?.dataFim ?? diaDoEvento)
  const [erros, setErros] = useState<Record<string, string[]>>({})

  const salvar = useMutation({
    mutationFn: () => {
      const corpo = { nome: nome.trim() === '' ? null : nome.trim(), dataInicio: inicio, dataFim: fim }
      return campanha
        ? atualizar<CampanhaVisivel>(`/api/cronograma/${campanha.id}`, corpo)
        : criar<CampanhaVisivel>('/api/cronograma', { ...corpo, eventoId })
    },
    onSuccess: async () => {
      await clienteDeQuery.invalidateQueries({ queryKey: chaves.cronograma(eventoId) })
      aoFechar()
    },
    onError: (erro) => {
      if (erro instanceof ErroDeRequisicao && erro.campos) {
        setErros(erro.campos)
        return
      }
      avisos.falhou('Não consegui salvar a janela', mensagemDoErro(erro))
    },
  })

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={campanha ? 'Ajustar a janela' : 'Definir a janela da campanha'}
      descricao="O período em que a divulgação acontece. Posts só podem ser marcados dentro dele."
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={() => salvar.mutate()}>
            {campanha ? 'Salvar janela' : 'Criar campanha'}
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault()
          salvar.mutate()
        }}
      >
        <Campo rotulo="Nome da campanha" ajuda="Opcional" erro={erros.nome?.[0]}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
              placeholder="Divulgação da edição 15"
            />
          )}
        </Campo>

        <LinhaDeCampos>
          <Campo rotulo="Começa em" obrigatorio erro={erros.dataInicio?.[0]}>
            {(props) => (
              <Entrada
                {...props}
                type="date"
                value={inicio}
                onChange={(evento) => setInicio(evento.target.value)}
              />
            )}
          </Campo>

          <Campo rotulo="Termina em" obrigatorio erro={erros.dataFim?.[0]}>
            {(props) => (
              <Entrada
                {...props}
                type="date"
                value={fim}
                min={inicio}
                onChange={(evento) => setFim(evento.target.value)}
              />
            )}
          </Campo>
        </LinhaDeCampos>

        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
