'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { Selecao } from '@/components/ui/selecao'
import { atualizar, criar, mensagemDoErro } from '@/lib/http'
import { centavosDeTexto, textoDeCentavos } from '@/lib/money'
import { chaves } from '@/lib/query'
import {
  GRUPOS_DE_ITEM,
  ROTULO_GRUPO,
  ROTULO_UNIDADE,
  UNIDADES,
  type GrupoDeItem,
  type Unidade,
} from '@/modules/estoque/schema'
import type { ItemVisivel } from '@/modules/estoque/types'

/**
 * Criar e editar item de estoque. Só o nome é obrigatório: quem chega do fim de
 * uma festa quer anotar "vodca" e seguir, e preço e mínimo se completam depois.
 */
export function FormularioDeItem({
  item,
  aoFechar,
  aoSalvar,
}: {
  item: ItemVisivel | null
  aoFechar: () => void
  aoSalvar?: (salvo: ItemVisivel) => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [nome, setNome] = useState(item?.nome ?? '')
  const [grupo, setGrupo] = useState<GrupoDeItem>(item?.grupo ?? 'bebida')
  const [unidade, setUnidade] = useState<Unidade>(item?.unidade ?? 'garrafa')
  const [preco, setPreco] = useState(textoDeCentavos(item?.custoReferenciaCentavos))
  const [minimo, setMinimo] = useState(item?.estoqueMinimo?.toString() ?? '')
  const [erro, setErro] = useState<string>()

  const salvar = useMutation({
    mutationFn: () => {
      const dados = {
        nome: nome.trim(),
        grupo,
        unidade,
        custoReferenciaCentavos: centavosDeTexto(preco),
        estoqueMinimo: minimo.trim() === '' ? null : Number(minimo),
      }
      return item
        ? atualizar<ItemVisivel>(`/api/estoque/itens/${item.id}`, dados)
        : criar<ItemVisivel>('/api/estoque/itens', dados)
    },
    onSuccess: (salvo) => {
      void clienteDeQuery.invalidateQueries({ queryKey: chaves.estoque() })
      aoSalvar?.(salvo)
      aoFechar()
    },
    onError: (falha) => avisos.falhou('Não consegui salvar o item', mensagemDoErro(falha)),
  })

  function enviar() {
    if (!nome.trim()) {
      setErro('dê um nome ao item')
      return
    }
    salvar.mutate()
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={item ? 'Editar item' : 'Novo item'}
      descricao={item?.nome ?? 'O que você guarda de uma festa para a outra'}
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={enviar}>
            Salvar item
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(evento) => {
          evento.preventDefault()
          evento.stopPropagation()
          enviar()
        }}
      >
        <Campo rotulo="Nome" erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={nome}
              maxLength={120}
              onChange={(evento) => {
                setNome(evento.target.value)
                setErro(undefined)
              }}
              placeholder="Ex.: Vodca 1L"
            />
          )}
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Grupo">
            {(props) => (
              <Selecao
                {...props}
                valor={grupo}
                aoMudar={(valor) => setGrupo(valor as GrupoDeItem)}
                opcoes={GRUPOS_DE_ITEM.map((opcao) => ({ valor: opcao, rotulo: ROTULO_GRUPO[opcao] }))}
              />
            )}
          </Campo>
          <Campo rotulo="Conta em">
            {(props) => (
              <Selecao
                {...props}
                valor={unidade}
                aoMudar={(valor) => setUnidade(valor as Unidade)}
                opcoes={UNIDADES.map((opcao) => ({
                  valor: opcao,
                  rotulo: ROTULO_UNIDADE[opcao].varios.replace(/^./, (letra) => letra.toUpperCase()),
                }))}
              />
            )}
          </Campo>
          <Campo rotulo="Preço por unidade" ajuda="Só para estimar o valor parado.">
            {(props) => (
              <EntradaValor
                {...props}
                prefixo="R$"
                value={preco}
                onChange={(evento) => setPreco(evento.target.value)}
                placeholder="0,00"
              />
            )}
          </Campo>
          <Campo rotulo="Estoque mínimo" ajuda="Abaixo disto, o Início avisa.">
            {(props) => (
              <Entrada
                {...props}
                type="number"
                inputMode="numeric"
                min={0}
                value={minimo}
                onChange={(evento) => setMinimo(evento.target.value)}
                className="num text-right"
                placeholder="Sem mínimo"
              />
            )}
          </Campo>
        </div>
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
