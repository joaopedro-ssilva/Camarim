'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, ErroDeRequisicao } from '@/lib/http'
import { chaves } from '@/lib/query'
import { plural } from '@/lib/ui'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { SeletorDeCor } from '@/components/ui/seletor-de-cor'
import type { LocalVisivel } from '@/modules/locais/types'
import { FiltroSimples } from '@/components/ui/selecao'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import { ehCorDeIdentidade, type CorDeIdentidade } from '@/lib/cores'
import { TIMEZONE_PADRAO, utcParaInputLocal } from '@/lib/dates'
import { percentualDeBps } from '@/lib/money'
import { deslocarDataHoraLocal } from '@/modules/eventos/domain/evento'
import type { EventoNaLista } from '@/modules/eventos/types'
import {
  reidratarEventoDetalhado,
  type EventoDetalhadoSerializado,
} from '@/modules/eventos/wire'

interface Rascunho {
  nome: string
  /**
   * Só existe no modo editar.
   *
   * Evento novo nasce sempre "planejado" — perguntar o status na criação seria
   * pedir uma decisão que ainda não foi tomada. Já na edição é onde o produtor
   * confirma a festa, marca como realizada depois da noite, ou cancela.
   */
  status: StatusEvento
  /** null = a cor é derivada do nome (lib/cores.ts). */
  cor: CorDeIdentidade | null
  localId: string
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: string
  percentualImposto: string
}

interface RascunhoDoServidor {
  nome: string
  cor: string | null
  localId: string | null
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: number | null
  percentualImposto: string
  totalDeCustos: number
  totalDeReceitas: number
}

/**
 * Formulário de evento — criar, duplicar e editar são a mesma tela.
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
  modo = origem ? 'duplicar' : 'criar',
  timezone = TIMEZONE_PADRAO,
}: {
  aberto: boolean
  aoFechar: () => void
  aoSalvar: (evento: { id: string }) => void
  /** O evento de partida. Obrigatório em 'duplicar' e em 'editar'. */
  origem?: EventoNaLista
  /**
   * O que a tela está fazendo.
   *
   * É explícito, e não inferido de `origem`, porque duplicar e editar recebem
   * a MESMA origem e fazem coisas opostas — um cria registro novo, o outro
   * altera o existente. Inferir pela presença de `origem` deixaria os dois
   * indistinguíveis, e o erro silencioso seria "editei quando queria duplicar".
   *
   * O padrão mantém as chamadas antigas funcionando sem alteração.
   */
  modo?: 'criar' | 'duplicar' | 'editar'
  /** Necessário só em 'editar', para converter o instante salvo em hora local. */
  timezone?: string
}) {
  /*
   * Os locais cadastrados, para o seletor.
   *
   * `staleTime` alto porque cadastro de local muda raramente e o formulário
   * abre muitas vezes: buscar de novo a cada abertura seria ida ao servidor para
   * devolver a mesma lista.
   */
  const { data: locais = [] } = useQuery({
    queryKey: ['locais'],
    queryFn: () => buscar<LocalVisivel[]>('/api/locais'),
    staleTime: 5 * 60 * 1000,
  })

  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const duplicando = modo === 'duplicar'
  const editando = modo === 'editar'

  const [rascunho, setRascunho] = useState<Rascunho>(() => rascunhoInicial())
  const [erros, setErros] = useState<Record<string, string[]>>({})

  // Só na duplicação: o servidor devolve os campos da origem e a data sugerida.
  const { data: doServidor } = useQuery({
    queryKey: ['rascunho-duplicacao', origem?.id],
    queryFn: () => buscar<RascunhoDoServidor>(`/api/eventos/${origem!.id}/duplicar`),
    enabled: duplicando,
    staleTime: 0,
  })

  /*
   * Editar preenche a partir do evento que já está em memória — nenhuma busca.
   *
   * Os valores vêm de `origem`, que a tela do evento já tem carregado. O
   * endpoint de duplicação NÃO serve aqui: ele devolve a data da semana
   * seguinte, que é o certo para duplicar e errado para editar.
   *
   * A conversão do instante para o campo de data passa por `utcParaInputLocal`
   * e nunca por `new Date()` — regra inviolável nº 7. O banco guarda UTC; o
   * campo mostra a hora da casa.
   */
  useEffect(() => {
    if (!editando || !origem || !aberto) return
    setRascunho({
      nome: origem.nome,
      status: origem.status,
      cor: ehCorDeIdentidade(origem.cor) ? origem.cor : null,
      localId: origem.localId ?? '',
      dataInicioLocal: utcParaInputLocal(origem.dataInicio, timezone),
      dataFimLocal: utcParaInputLocal(origem.dataFim, timezone),
      capacidade: origem.capacidade === null ? '' : String(origem.capacidade),
      percentualImposto: percentualDeBps(origem.percentualImpostoBps),
    })
    setErros({})
  }, [editando, origem, aberto, timezone])

  useEffect(() => {
    if (!doServidor) return
    setRascunho({
      nome: doServidor.nome,
      // A cópia nasce planejada, mesmo que a origem já tenha acontecido: o
      // evento novo ainda não foi confirmado com ninguém.
      status: 'planejado',
      // A festa duplicada herda a cor da origem: é a mesma série.
      cor: ehCorDeIdentidade(doServidor.cor) ? doServidor.cor : null,
      // A cópia herda o local da origem: é a mesma casa, na maioria das vezes.
      localId: doServidor.localId ?? '',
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
        // Só na edição: em criar e duplicar o servidor aplica o padrão, e mandar
        // "planejado" explicitamente seria decidir por ele.
        ...(editando && { status: rascunho.status }),
        // String vazia significa "sem local", e o contrato espera null.
        localId: rascunho.localId || null,
        dataInicioLocal: rascunho.dataInicioLocal,
        dataFimLocal: rascunho.dataFimLocal,
        capacidade: rascunho.capacidade === '' ? null : Number(rascunho.capacidade),
        percentualImposto: rascunho.percentualImposto || '0',
      }

      if (editando && origem) {
        /*
         * PATCH da linha, não POST: editar não cria registro novo e não copia
         * custo nenhum. O contrato aceita campo a campo (atualizarEvento), o
         * que mantém esta tela compatível com a edição de célula da grade.
         */
        const evento = await atualizar<EventoDetalhadoSerializado>(
          `/api/eventos/${origem.id}`,
          corpo,
        )
        return { evento: reidratarEventoDetalhado(evento), copiados: 0 }
      }

      if (duplicando && origem) {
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
      if (editando) {
        avisos.avisar({ tipo: 'neutro', titulo: 'evento atualizado' })
      }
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
      const oQueFalhou = editando
        ? 'não consegui salvar'
        : duplicando
          ? 'não consegui duplicar'
          : 'não consegui criar'
      avisos.falhou(oQueFalhou, mensagemDoErro(erro))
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
      titulo={editando ? 'Editar evento' : duplicando ? 'Duplicar evento' : 'Criar evento'}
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
            {editando ? 'Salvar alterações' : duplicando ? 'Duplicar evento' : 'Salvar evento'}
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
        {/*
          O local deixou de ser texto livre e virou seleção do cadastro.

          Era "Campo livre; não vira cadastro" — decisão revista pelo dono do
          produto, e com razão: a mesma casa se repete em dezenas de eventos, e
          redigitar contraria o valor central do produto. Pior, "Galpão 7" e
          "Galpão 07" viravam dois lugares para qualquer agrupamento futuro.

          Escolher um local com capacidade preenche a capacidade do evento
          quando ela está VAZIA. Nunca sobrescreve: a lotação do evento pode ser
          menor que a da casa (meia casa, área VIP fechada), e apagar um número
          que o usuário digitou é a forma mais rápida de perder a confiança dele.
        */}
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-tinta2">Local</span>
          <FiltroSimples
            rotulo="Local do evento"
            valor={rascunho.localId}
            aoMudar={(valor) => {
              const escolhido = locais.find((item) => item.id === valor)
              setRascunho((atual) => ({
                ...atual,
                localId: valor,
                ...(atual.capacidade === '' && escolhido?.capacidade
                  ? { capacidade: String(escolhido.capacidade) }
                  : {}),
              }))
            }}
            opcoes={[
              { valor: '', rotulo: 'Sem local definido' },
              ...locais.map((item) => ({ valor: item.id, rotulo: item.nome })),
            ]}
            className="w-full"
          />
          <span className="text-2xs text-tinta3">
            Cadastre casas e galpões em Cadastros · Locais
          </span>
        </label>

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

        {/*
          O status só aparece ao EDITAR, e é aqui que ele mora porque é aqui que
          o produtor vem quando a festa muda de situação — confirmar depois do
          contrato assinado, marcar realizada na segunda de manhã, cancelar
          quando cai.

          Cancelado e arquivado ficam fora de toda agregação (seção 7), então
          trocar para cancelado aqui tira o evento das somas do Início e do
          comparativo sem apagar nada. É por isso que cancelar é um status, e não
          um botão de excluir.
        */}
        {editando ? (
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-tinta2">Situação</span>
            <FiltroSimples
              rotulo="Situação do evento"
              valor={rascunho.status}
              aoMudar={(valor) =>
                setRascunho((atual) => ({ ...atual, status: valor as StatusEvento }))
              }
              opcoes={Object.entries(ROTULO_STATUS).map(([valor, rotulo]) => ({
                valor,
                rotulo,
              }))}
              className="w-full"
            />
            <span className="text-2xs text-tinta3">
              Cancelado sai das somas do Início e do comparativo, sem apagar o evento
            </span>
          </label>
        ) : null}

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
    status: 'planejado',
    // Nasce sem cor escolhida: o emblema já mostra a derivada do nome, e o
    // usuário só mexe se quiser outra.
    cor: null,
    localId: '',
    dataInicioLocal: `${dia}T22:00`,
    dataFimLocal: deslocarDataHoraLocal(`${dia}T04:00`, 1),
    capacidade: '',
    percentualImposto: '0',
  }
}
