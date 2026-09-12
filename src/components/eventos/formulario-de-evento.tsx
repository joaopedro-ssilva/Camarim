'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { buscar, criar, mensagemDoErro, ErroDeRequisicao } from '@/lib/http'
import { chaves } from '@/lib/query'
import { plural } from '@/lib/ui'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { SeletorDeCor } from '@/components/ui/seletor-de-cor'
import { ehCorDeIdentidade, type CorDeIdentidade } from '@/lib/cores'
import { deslocarDataHoraLocal } from '@/modules/eventos/domain/evento'
import type { EventoNaLista } from '@/modules/eventos/types'
import {
  reidratarEventoDetalhado,
  type EventoDetalhadoSerializado,
} from '@/modules/eventos/wire'

interface Rascunho {
  nome: string
  /** null = a cor é derivada do nome (lib/cores.ts). */
  cor: CorDeIdentidade | null
  local: string
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: string
  percentualImposto: string
}

interface RascunhoDoServidor {
  nome: string
  cor: string | null
  local: string | null
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: number | null
  percentualImposto: string
  totalDeCustos: number
  totalDeReceitas: number
}

/**
 * Formulário de evento — criar e duplicar são a mesma tela.
 *
 * Duplicar é a funcionalidade mais importante do produto e precisa levar menos
 * de um minuto do clique ao evento pronto (seção 8). Por isso:
 *  - o rascunho vem do servidor já preenchido, com a data da semana seguinte
 *  - o campo de nome recebe foco e seleção, para trocar "Sexta 12" por
 *    "Sexta 19" sem apagar caractere por caractere
 *  - o resto costuma estar certo, então Enter salva
 */
export function FormularioDeEvento({
  aberto,
  aoFechar,
  aoSalvar,
  origem,
}: {
  aberto: boolean
  aoFechar: () => void
  aoSalvar: (evento: { id: string }) => void
  /** Presente = duplicação. Ausente = evento novo do zero. */
  origem?: EventoNaLista
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const duplicando = Boolean(origem)

  const [rascunho, setRascunho] = useState<Rascunho>(() => rascunhoInicial())
  const [erros, setErros] = useState<Record<string, string[]>>({})

  // Só na duplicação: o servidor devolve os campos da origem e a data sugerida.
  const { data: doServidor } = useQuery({
    queryKey: ['rascunho-duplicacao', origem?.id],
    queryFn: () => buscar<RascunhoDoServidor>(`/api/eventos/${origem!.id}/duplicar`),
    enabled: duplicando,
    staleTime: 0,
  })

  useEffect(() => {
    if (!doServidor) return
    setRascunho({
      nome: doServidor.nome,
      // A festa duplicada herda a cor da origem: é a mesma série.
      cor: ehCorDeIdentidade(doServidor.cor) ? doServidor.cor : null,
      local: doServidor.local ?? '',
      dataInicioLocal: doServidor.dataInicioLocal,
      dataFimLocal: doServidor.dataFimLocal,
      capacidade: doServidor.capacidade === null ? '' : String(doServidor.capacidade),
      percentualImposto: doServidor.percentualImposto,
    })
  }, [doServidor])

  const salvar = useMutation({
    mutationFn: async () => {
      const corpo = {
        nome: rascunho.nome,
        cor: rascunho.cor,
        local: rascunho.local,
        dataInicioLocal: rascunho.dataInicioLocal,
        dataFimLocal: rascunho.dataFimLocal,
        capacidade: rascunho.capacidade === '' ? null : Number(rascunho.capacidade),
        percentualImposto: rascunho.percentualImposto || '0',
      }

      if (origem) {
        const resposta = await criar<{
          evento: EventoDetalhadoSerializado
          custosCopiados: number
          receitasCopiadas: number
        }>(`/api/eventos/${origem.id}/duplicar`, { ...corpo, copiarCronograma: true })
        return {
          evento: reidratarEventoDetalhado(resposta.evento),
          copiados: resposta.custosCopiados + resposta.receitasCopiadas,
        }
      }

      const evento = await criar<EventoDetalhadoSerializado>('/api/eventos', corpo)
      return { evento: reidratarEventoDetalhado(evento), copiados: 0 }
    },
    onSuccess: ({ evento, copiados }) => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.eventos() })
      if (copiados > 0) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'evento duplicado',
          detalhe: `${plural(copiados, 'linha copiada', 'linhas copiadas')}, com os realizados zerados.`,
        })
      }
      aoSalvar(evento)
    },
    onError: (erro) => {
      if (erro instanceof ErroDeRequisicao && erro.campos) {
        setErros(erro.campos)
        return
      }
      avisos.falhou(duplicando ? 'não consegui duplicar' : 'não consegui criar', mensagemDoErro(erro))
    },
  })

  function campo<Chave extends keyof Rascunho>(chave: Chave) {
    return {
      value: rascunho[chave],
      onChange: (evento: { target: { value: string } }) => {
        setRascunho((atual) => ({ ...atual, [chave]: evento.target.value }))
        setErros((atuais) => {
          if (!atuais[chave]) return atuais
          const proximos = { ...atuais }
          delete proximos[chave]
          return proximos
        })
      },
    }
  }

  const erro = (chave: string): string | undefined => erros[chave]?.[0]

  return (
    <Modal
      aberto={aberto}
      aoFechar={(estado) => {
        if (!estado) aoFechar()
      }}
      titulo={duplicando ? 'Duplicar evento' : 'Criar evento'}
      descricao={
        duplicando && doServidor
          ? `leva junto ${plural(doServidor.totalDeCustos, 'custo', 'custos')} e ${plural(
              doServidor.totalDeReceitas,
              'receita',
              'receitas',
            )}, com os realizados zerados.`
          : undefined
      }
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
            {duplicando ? 'Duplicar evento' : 'Salvar evento'}
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(evento) => {
          evento.preventDefault()
          salvar.mutate()
        }}
      >
        {/*
          A cor fica COLADA no nome, e não num campo próprio lá embaixo, porque
          é dele que ela deriva: o emblema mostra o resultado enquanto se digita,
          e clicar nele troca a cor. Um campo "Cor" separado obrigaria a olhar
          para dois lugares para entender uma coisa só.

          Não há upload de foto — armazenamento de arquivo está fora do escopo
          (seção 2). As iniciais em bloco de cor não são substituto temporário:
          num grid denso, logo em 32px vira borrão e duas letras não.
        */}
        <Campo
          rotulo="Nome"
          obrigatorio
          ajuda="Clique no bloco colorido para trocar a cor da festa"
          erro={erro('nome')}
        >
          {(props) => (
            <span className="flex items-center gap-2">
              <SeletorDeCor
                nome={rascunho.nome || 'Evento'}
                cor={rascunho.cor}
                aoEscolher={(cor) => setRascunho((atual) => ({ ...atual, cor }))}
                conteudo={
                  <EmblemaDeEvento
                    nome={rascunho.nome || 'Evento'}
                    cor={rascunho.cor}
                    tamanho="grande"
                  />
                }
              />
              <Entrada
                {...props}
                {...campo('nome')}
                autoFocus
                // Seleciona tudo ao focar: na duplicação semanal, o nome muda
                // inteiro ("Sexta 12" vira "Sexta 19") e apagar letra por letra é
                // o que faz a tarefa passar de um minuto.
                onFocus={(evento) => evento.currentTarget.select()}
                placeholder="Sexta Baile"
              />
            </span>
          )}
        </Campo>

        <Campo rotulo="Local" ajuda="Campo livre; não vira cadastro" erro={erro('local')}>
          {(props) => <Entrada {...props} {...campo('local')} placeholder="Galpão 7" />}
        </Campo>

        <LinhaDeCampos>
          <Campo rotulo="Início" obrigatorio erro={erro('dataInicioLocal')}>
            {(props) => (
              <Entrada {...props} type="datetime-local" {...campo('dataInicioLocal')} />
            )}
          </Campo>
          <Campo
            rotulo="Fim"
            obrigatorio
            ajuda="Pode virar o dia"
            erro={erro('dataFimLocal')}
          >
            {(props) => <Entrada {...props} type="datetime-local" {...campo('dataFimLocal')} />}
          </Campo>
        </LinhaDeCampos>

        <LinhaDeCampos>
          <Campo rotulo="Capacidade" erro={erro('capacidade')}>
            {(props) => (
              <Entrada
                {...props}
                type="number"
                inputMode="numeric"
                min={0}
                {...campo('capacidade')}
                className="num text-right"
              />
            )}
          </Campo>
          <Campo
            rotulo="Imposto (%)"
            ajuda="Sobre a receita bruta"
            erro={erro('percentualImposto')}
          >
            {(props) => <EntradaValor {...props} {...campo('percentualImposto')} />}
          </Campo>
        </LinhaDeCampos>

        {/* Permite Enter salvar sem precisar de botão visível duplicado. */}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}

/**
 * Padrão para evento novo: próxima sexta, 22h às 4h. É o formato mais comum do
 * público-alvo, e chutar certo poupa quatro toques no celular.
 */
function rascunhoInicial(): Rascunho {
  const agora = new Date()
  const diasAteSexta = (5 - agora.getDay() + 7) % 7 || 7
  const sexta = new Date(agora.getTime() + diasAteSexta * 86_400_000)
  const dia = `${sexta.getFullYear()}-${String(sexta.getMonth() + 1).padStart(2, '0')}-${String(
    sexta.getDate(),
  ).padStart(2, '0')}`

  return {
    nome: '',
    // Nasce sem cor escolhida: o emblema já mostra a derivada do nome, e o
    // usuário só mexe se quiser outra.
    cor: null,
    local: '',
    dataInicioLocal: `${dia}T22:00`,
    dataFimLocal: deslocarDataHoraLocal(`${dia}T04:00`, 1),
    capacidade: '',
    percentualImposto: '0',
  }
}
