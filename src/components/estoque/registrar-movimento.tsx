'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Botao } from '@/components/ui/botao'
import { AreaDeTexto, Campo, Entrada, EntradaValor } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { Selecao } from '@/components/ui/selecao'
import { criar, mensagemDoErro } from '@/lib/http'
import { centavosDeTexto } from '@/lib/money'
import { chaves } from '@/lib/query'
import { comUnidade, diferencaDaContagem, quantidadeComSinal } from '@/modules/estoque/domain/estoque'
import type { ItemVisivel } from '@/modules/estoque/types'

type Tipo = 'compra' | 'perda' | 'ajuste'

const PERGUNTA: Record<Tipo, { campo: string; ajuda: string }> = {
  compra: { campo: 'Quantas entraram', ajuda: 'Compra guardada para as próximas festas.' },
  perda: { campo: 'Quantas saíram', ajuda: 'Quebrou, venceu, foi cortesia da casa.' },
  ajuste: {
    campo: 'Quantas você contou',
    ajuda: 'Escreva o que tem na prateleira. O sistema acerta a diferença.',
  },
}

/**
 * Lançar no estoque da produtora: compra, perda ou contagem.
 *
 * "Levado para a festa" e "sobrou" não entram aqui: moram na folha do evento,
 * para a quantidade ficar ligada à festa certa.
 *
 * Otimista como o resto do sistema: o saldo muda na tabela e o modal fecha na
 * hora. Se o servidor recusar, o saldo volta e o aviso diz por quê.
 */
export function RegistrarMovimento({
  itens,
  itemInicial,
  hoje,
  aoFechar,
}: {
  itens: ItemVisivel[]
  itemInicial: string | null
  hoje: string
  aoFechar: () => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [tipo, setTipo] = useState<Tipo>('compra')
  const [itemId, setItemId] = useState<string | null>(itemInicial ?? itens[0]?.id ?? null)
  const [quantidade, setQuantidade] = useState('')
  const [preco, setPreco] = useState('')
  const [dia, setDia] = useState(hoje)
  const [observacao, setObservacao] = useState('')
  const [erro, setErro] = useState<string>()

  const item = itens.find((candidato) => candidato.id === itemId) ?? null
  const numero = quantidade.trim() === '' ? null : Number(quantidade)
  const valido = numero !== null && Number.isInteger(numero) && numero >= (tipo === 'ajuste' ? 0 : 1)
  const diferenca =
    item && valido
      ? tipo === 'ajuste'
        ? diferencaDaContagem(item.saldo, numero)
        : quantidadeComSinal(tipo, numero)
      : null
  const saldoNovo = item && diferenca !== null ? item.saldo + diferenca : null

  const registrar = useMutation({
    mutationFn: () => {
      const base = { itemId, dia, observacao: observacao.trim() || null }
      if (tipo === 'ajuste') return criar<ItemVisivel>('/api/estoque/movimentos', { ...base, tipo, contado: numero })
      if (tipo === 'perda') return criar<ItemVisivel>('/api/estoque/movimentos', { ...base, tipo, quantidade: numero })
      return criar<ItemVisivel>('/api/estoque/movimentos', {
        ...base,
        tipo,
        quantidade: numero,
        custoUnitarioCentavos: centavosDeTexto(preco),
      })
    },
    onMutate: async () => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.estoque(), exact: true })
      const antes = clienteDeQuery.getQueryData<ItemVisivel[]>(chaves.estoque())
      clienteDeQuery.setQueryData<ItemVisivel[]>(chaves.estoque(), (atual) =>
        atual?.map((linha) =>
          linha.id === itemId && saldoNovo !== null ? { ...linha, saldo: saldoNovo, ultimoDia: dia } : linha,
        ),
      )
      aoFechar()
      return { antes }
    },
    onError: (falha, _variaveis, contexto) => {
      if (contexto?.antes) clienteDeQuery.setQueryData(chaves.estoque(), contexto.antes)
      avisos.falhou('Não consegui lançar', mensagemDoErro(falha))
    },
    onSettled: () => void clienteDeQuery.invalidateQueries({ queryKey: chaves.estoque() }),
  })

  function enviar() {
    if (!item) {
      setErro('escolha um item')
      return
    }
    if (!valido) {
      setErro(tipo === 'ajuste' ? 'escreva quantas você contou' : 'escreva uma quantidade inteira')
      return
    }
    if (saldoNovo !== null && saldoNovo < 0) {
      setErro(`há só ${comUnidade(item.saldo, item.unidade)}; faça uma contagem se o número estiver errado`)
      return
    }
    registrar.mutate()
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo="Lançar no estoque"
      descricao="O que entrou, saiu ou foi contado fora de uma festa"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" onClick={enviar}>
            Salvar lançamento
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(evento) => {
          evento.preventDefault()
          enviar()
        }}
      >
        <ControleSegmentado
          rotulo="Tipo de lançamento"
          valor={tipo}
          aoMudar={(valor) => {
            setTipo(valor)
            setErro(undefined)
          }}
          opcoes={[
            { valor: 'compra', rotulo: 'Compra' },
            { valor: 'perda', rotulo: 'Perda' },
            { valor: 'ajuste', rotulo: 'Contagem' },
          ]}
        />
        <Campo rotulo="Item">
          {(props) => (
            <Selecao
              {...props}
              valor={itemId}
              aoMudar={(valor) => {
                setItemId(valor)
                setErro(undefined)
              }}
              opcoes={itens.map((opcao) => ({
                valor: opcao.id,
                rotulo: opcao.nome,
                detalhe: comUnidade(opcao.saldo, opcao.unidade),
              }))}
            />
          )}
        </Campo>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo={PERGUNTA[tipo].campo} erro={erro} ajuda={PERGUNTA[tipo].ajuda}>
            {(props) => (
              <Entrada
                {...props}
                autoFocus
                type="number"
                inputMode="numeric"
                min={0}
                value={quantidade}
                onChange={(evento) => {
                  setQuantidade(evento.target.value)
                  setErro(undefined)
                }}
                className="num text-right"
              />
            )}
          </Campo>
          <Campo rotulo="Dia">
            {(props) => (
              <Entrada {...props} type="date" value={dia} max={hoje} onChange={(evento) => setDia(evento.target.value)} />
            )}
          </Campo>
          {tipo === 'compra' ? (
            <Campo rotulo="Preço por unidade" detalhe="opcional" ajuda="Atualiza o preço de referência do item.">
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
          ) : null}
        </div>
        <Campo rotulo="Observação" detalhe="opcional">
          {(props) => (
            <AreaDeTexto
              {...props}
              rows={2}
              maxLength={300}
              value={observacao}
              onChange={(evento) => setObservacao(evento.target.value)}
            />
          )}
        </Campo>
        {item && saldoNovo !== null ? (
          <p className="rounded-[var(--raio)] border border-linha bg-realce px-4 py-3 text-sm text-tinta2">
            {item.nome}: <span className="num">{comUnidade(item.saldo, item.unidade)}</span>
            {' → '}
            <span className="num font-semibold text-tinta-forte">{comUnidade(saldoNovo, item.unidade)}</span>
          </p>
        ) : null}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
