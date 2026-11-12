'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Interruptor } from '@/components/ui/interruptor'
import { Modal } from '@/components/ui/modal'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { SeletorDeCorEmLinha } from '@/components/ui/seletor-de-cor'
import { useAvisos } from '@/components/ui/avisos'
import type { CorDeIdentidade } from '@/lib/cores'
import { criar, mensagemDoErro } from '@/lib/http'
import { chaves } from '@/lib/query'
import {
  ROTULO_USO,
  USOS_CATEGORIA,
  type NaturezaCategoria,
  type UsoCategoria,
} from '@/modules/categorias/schema'
import type { CategoriaVisivel } from '@/modules/categorias/types'

/**
 * Nova categoria: nome, natureza, cor e — conforme a natureza — onde ela é
 * usada (custo) ou se é bilheteria (receita).
 *
 * Aberto de dois lugares: o cadastro e o "Adicionar" das grades do evento.
 * Na grade a natureza já está decidida pela aba (custo em Custos, receita em
 * Receitas), então ela chega em `natureza` e o seletor some — perguntar o que
 * a tela já sabe é atrito. Lá também a categoria de custo nasce servindo ao
 * evento, que é onde ela vai ser usada agora.
 */
export function FormularioDeCategoria({
  aoFechar,
  natureza: naturezaFixa,
  aoCriar,
}: {
  aoFechar: () => void
  natureza?: NaturezaCategoria
  aoCriar?: (categoria: CategoriaVisivel) => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [nome, setNome] = useState('')
  const [natureza, setNatureza] = useState<NaturezaCategoria>(naturezaFixa ?? 'custo')
  const [cor, setCor] = useState<CorDeIdentidade | null>(null)
  const [uso, setUso] = useState<UsoCategoria>('evento')
  const [ehBilheteria, setEhBilheteria] = useState(false)
  const [erro, setErro] = useState<string | undefined>()

  const salvar = useMutation({
    mutationFn: () =>
      criar<CategoriaVisivel>('/api/categorias', {
        nome: nome.trim(),
        natureza,
        cor,
        ...(natureza === 'custo' ? { uso } : { ehBilheteria }),
      }),
    onSuccess: (criada) => {
      void clienteDeQuery.invalidateQueries({ queryKey: chaves.categorias() })
      aoCriar?.(criada)
      aoFechar()
    },
    onError: (falha) => avisos.falhou('Não consegui criar a categoria', mensagemDoErro(falha)),
  })

  function enviar() {
    if (!nome.trim()) {
      setErro('dê um nome à categoria')
      return
    }
    salvar.mutate()
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={
        naturezaFixa === 'custo'
          ? 'Nova categoria de custo'
          : naturezaFixa === 'receita'
            ? 'Nova categoria de receita'
            : 'Nova categoria'
      }
      descricao="Classifica contas e receitas em todo evento"
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={enviar}>
            Salvar categoria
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
              onChange={(evento) => {
                setNome(evento.target.value)
                setErro(undefined)
              }}
              placeholder={natureza === 'receita' ? 'Ex.: Bar' : 'Ex.: Estrutura e som'}
            />
          )}
        </Campo>

        {naturezaFixa ? null : (
          <div className="flex flex-col gap-2">
            <span className="rotulo">Natureza</span>
            <div className="vidro-fino self-start rounded-[14px] p-1">
              <ControleSegmentado
                rotulo="Natureza"
                tamanho="sm"
                valor={natureza}
                aoMudar={setNatureza}
                opcoes={[
                  { valor: 'custo', rotulo: 'Custo' },
                  { valor: 'receita', rotulo: 'Receita' },
                ]}
              />
            </div>
          </div>
        )}

        <SeletorDeCorEmLinha nome={nome || 'categoria'} cor={cor} aoEscolher={setCor} rotulo="Cor" />

        {natureza === 'custo' ? (
          naturezaFixa ? null : (
            <div className="flex flex-col gap-2">
              <span className="rotulo">Onde é usada</span>
              <div className="vidro-fino self-start rounded-[14px] p-1">
                <ControleSegmentado
                  rotulo="Onde é usada"
                  tamanho="sm"
                  valor={uso}
                  aoMudar={setUso}
                  opcoes={USOS_CATEGORIA.map((valor) => ({ valor, rotulo: ROTULO_USO[valor] }))}
                />
              </div>
              <p className="text-xs text-tinta3">
                Fixo aparece no custo mensal; evento, na grade de cada festa.
              </p>
            </div>
          )
        ) : (
          <label className="flex items-center justify-between gap-4 rounded-[var(--raio)] border border-linha px-4 py-3">
            <span>
              <span className="block text-sm font-semibold text-tinta-forte">É bilheteria</span>
              <span className="block text-xs text-tinta3">
                Entra no ticket médio e escala com a lotação no ponto de equilíbrio
              </span>
            </span>
            <Interruptor ligado={ehBilheteria} aoMudar={setEhBilheteria} rotulo="É bilheteria" />
          </label>
        )}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
