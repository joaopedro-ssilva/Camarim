'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, criar, ErroDeRequisicao, mensagemDoErro } from '@/lib/http'
import { hojeISO } from '@/lib/dates'
import { centavosDeTexto, textoDeCentavos } from '@/lib/money'
import { chaves } from '@/lib/query'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { CustoRecorrenteVisivel } from '@/modules/recorrentes/types'

interface Rascunho {
  categoriaId: string
  descricao: string
  valor: string
  diaVencimento: string
  vigenciaInicio: string
  vigenciaFim: string
}

/**
 * Formulário de custo fixo — criar e editar são a mesma tela.
 *
 * O mês de vigência é a decisão que o usuário erra com mais facilidade, então
 * o campo de início já vem com hoje preenchido e o de fim vem vazio com a
 * ajuda dizendo o que "vazio" significa. Custo fixo quase sempre é por prazo
 * indeterminado; pedir uma data de fim obrigatória faria todo mundo inventar
 * uma.
 */
export function FormularioDeRecorrente({
  aberto,
  aoFechar,
  categorias,
  emEdicao,
  timezone,
}: {
  aberto: boolean
  aoFechar: () => void
  categorias: CategoriaVisivel[]
  /** Presente = edição. Ausente = custo novo. */
  emEdicao: CustoRecorrenteVisivel | null
  timezone: string
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [rascunho, setRascunho] = useState<Rascunho>(() => ({
    categoriaId: emEdicao?.categoriaId ?? categorias[0]?.id ?? '',
    descricao: emEdicao?.descricao ?? '',
    valor: emEdicao ? textoDeCentavos(emEdicao.valorCentavos) : '',
    diaVencimento: emEdicao?.diaVencimento != null ? String(emEdicao.diaVencimento) : '',
    vigenciaInicio: emEdicao?.vigenciaInicio ?? hojeISO(timezone),
    vigenciaFim: emEdicao?.vigenciaFim ?? '',
  }))
  const [erros, setErros] = useState<Record<string, string[]>>({})

  const campo = <C extends keyof Rascunho>(chave: C, valor: Rascunho[C]) => {
    setRascunho((atual) => ({ ...atual, [chave]: valor }))
    // O erro some assim que o usuário mexe no campo que o causou: manter a
    // mensagem vermelha enquanto ele digita a correção é ruído.
    setErros((atuais) => {
      if (!atuais[chave]) return atuais
      const proximos = { ...atuais }
      delete proximos[chave]
      return proximos
    })
  }

  const salvar = useMutation({
    mutationFn: () => {
      const corpo = {
        categoriaId: rascunho.categoriaId,
        descricao: rascunho.descricao,
        valorCentavos: centavosDeTexto(rascunho.valor) ?? 0,
        diaVencimento:
          rascunho.diaVencimento.trim() === '' ? null : Number(rascunho.diaVencimento),
        vigenciaInicio: rascunho.vigenciaInicio,
        vigenciaFim: rascunho.vigenciaFim.trim() === '' ? null : rascunho.vigenciaFim,
      }
      return emEdicao
        ? atualizar<CustoRecorrenteVisivel>(`/api/recorrentes/${emEdicao.id}`, corpo)
        : criar<CustoRecorrenteVisivel>('/api/recorrentes', corpo)
    },
    onSuccess: async () => {
      await clienteDeQuery.invalidateQueries({ queryKey: chaves.recorrentes() })
      aoFechar()
    },
    onError: (erro) => {
      // O Zod do service devolve os erros por campo; a tela mostra cada um no
      // seu lugar em vez de um aviso genérico no topo.
      if (erro instanceof ErroDeRequisicao && erro.campos) {
        setErros(erro.campos)
        return
      }
      avisos.falhou('Não consegui salvar', mensagemDoErro(erro))
    },
  })

  const primeiroErro = (chave: keyof Rascunho | 'valorCentavos') => erros[chave]?.[0]

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo={emEdicao ? 'Editar custo fixo' : 'Novo custo fixo'}
      descricao="O que a produtora paga todo mês, com festa ou sem festa."
      largura="medio"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primario"
            carregando={salvar.isPending}
            onClick={() => salvar.mutate()}
          >
            {emEdicao ? 'Salvar alterações' : 'Cadastrar custo'}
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
        <Campo rotulo="Descrição" obrigatorio erro={primeiroErro('descricao')}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={rascunho.descricao}
              onChange={(evento) => campo('descricao', evento.target.value)}
              placeholder="Aluguel da sala"
            />
          )}
        </Campo>

        <LinhaDeCampos>
          <Campo rotulo="Categoria" obrigatorio erro={primeiroErro('categoriaId')}>
            {(props) => (
              <Selecao
                {...props}
                valor={rascunho.categoriaId || null}
                aoMudar={(valor) => campo('categoriaId', valor)}
                opcoes={categorias.map((categoria) => ({
                  valor: categoria.id,
                  rotulo: categoria.nome,
                }))}
                placeholder="Escolher categoria"
              />
            )}
          </Campo>

          <Campo
            rotulo="Valor por mês"
            obrigatorio
            erro={primeiroErro('valorCentavos') ?? primeiroErro('valor')}
          >
            {(props) => (
              <EntradaValor
                {...props}
                value={rascunho.valor}
                onChange={(evento) => campo('valor', evento.target.value)}
                onFocus={(evento) => evento.currentTarget.select()}
                placeholder="0,00"
              />
            )}
          </Campo>
        </LinhaDeCampos>

        <LinhaDeCampos>
          <Campo
            rotulo="Início da vigência"
            obrigatorio
            ajuda="O primeiro mês em que este custo conta"
            erro={primeiroErro('vigenciaInicio')}
          >
            {(props) => (
              <Entrada
                {...props}
                type="date"
                value={rascunho.vigenciaInicio}
                onChange={(evento) => campo('vigenciaInicio', evento.target.value)}
              />
            )}
          </Campo>

          <Campo
            rotulo="Fim da vigência"
            ajuda="Vazio = por prazo indeterminado"
            erro={primeiroErro('vigenciaFim')}
          >
            {(props) => (
              <Entrada
                {...props}
                type="date"
                value={rascunho.vigenciaFim}
                min={rascunho.vigenciaInicio}
                onChange={(evento) => campo('vigenciaFim', evento.target.value)}
              />
            )}
          </Campo>
        </LinhaDeCampos>

        <Campo
          rotulo="Dia do vencimento"
          ajuda="Opcional. Dia 31 cai no último dia dos meses curtos."
          erro={primeiroErro('diaVencimento')}
          className="sm:max-w-[12rem]"
        >
          {(props) => (
            <Entrada
              {...props}
              type="number"
              min={1}
              max={31}
              inputMode="numeric"
              value={rascunho.diaVencimento}
              onChange={(evento) => campo('diaVencimento', evento.target.value)}
              placeholder="—"
            />
          )}
        </Campo>

        {/* Enter salva: o botão de submit invisível é o que entrega isso sem
            duplicar o handler nem prender o formulário ao rodapé do modal. */}
        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

