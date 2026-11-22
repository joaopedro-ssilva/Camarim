'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { usePodeCadastrar } from '@/components/providers/permissoes'
import { FormularioDeLocal } from '@/components/cadastros/formulario-de-local'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, ErroDeRequisicao } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { Selo } from '@/components/ui/basicos'
import { IconeLixeira, IconeLocal, IconeMais } from '@/components/ui/icones'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { SeletorDeCorEmLinha } from '@/components/ui/seletor-de-cor'
import type { LocalVisivel } from '@/modules/locais/types'
import { Selecao } from '@/components/ui/selecao'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import { ehCorDeIdentidade, type CorDeIdentidade } from '@/lib/cores'
import { TIMEZONE_PADRAO, utcParaInputLocal } from '@/lib/dates'
import { DESCRICAO_STATUS, deslocarDataHoraLocal } from '@/modules/eventos/domain/evento'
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
}

interface RascunhoDoServidor {
  nome: string
  cor: string | null
  localId: string | null
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: number | null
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
  aoArquivar,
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
  /** Só em 'editar': o "Arquivar evento" do rodapé. Excluir de vez mora nos arquivados. */
  aoArquivar?: () => void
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
  const [cadastrandoLocal, setCadastrandoLocal] = useState(false)
  const podeCadastrar = usePodeCadastrar()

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
        avisos.avisar({ tipo: 'neutro', titulo: 'Evento atualizado' })
      }
      if (copiados > 0) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'Evento duplicado',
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
  const nomeParaCor = rascunho.nome || 'Evento'
  const duracao = descreverDuracao(rascunho.dataInicioLocal, rascunho.dataFimLocal)
  const localEscolhido = locais.find((item) => item.id === rascunho.localId)

  /** Escolhe um local e, se a capacidade do evento estiver vazia, sugere a dele. */
  function escolherLocal(localId: string, escolhido: LocalVisivel | undefined) {
    setRascunho((atual) => ({
      ...atual,
      localId,
      ...(atual.capacidade === '' && escolhido?.capacidade
        ? { capacidade: String(escolhido.capacidade) }
        : {}),
    }))
  }

  return (
    <Modal
      aberto={aberto}
      aoFechar={(estado) => {
        if (!estado) aoFechar()
      }}
      titulo={editando ? 'Editar evento' : duplicando ? 'Duplicar evento' : 'Criar evento'}
      descricao={
        editando && origem
          ? origem.nome
          : duplicando && doServidor
            ? `Leva junto ${plural(doServidor.totalDeCustos, 'custo', 'custos')} e ${plural(
                doServidor.totalDeReceitas,
                'receita',
                'receitas',
              )}, com os realizados zerados.`
            : undefined
      }
      rodape={
        <>
          {editando && aoArquivar ? (
            <button
              type="button"
              onClick={aoArquivar}
              title="Sai de todas as listas e somas. Dá para restaurar em Eventos, na área de arquivados."
              className="mr-auto inline-flex items-center gap-2 rounded-[var(--raio)] px-2 py-2 text-sm font-semibold text-critico hover:bg-critico-suave"
            >
              <IconeLixeira className="size-4" />
              Arquivar evento
            </button>
          ) : null}
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={() => salvar.mutate()}>
            {editando ? 'Salvar alterações' : duplicando ? 'Duplicar evento' : 'Salvar evento'}
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(evento) => {
          evento.preventDefault()
          salvar.mutate()
        }}
      >
        {/*
          O emblema fica COLADO no nome: é dele que a cor e as iniciais derivam,
          e ele muda enquanto se digita — o mesmo desenho que vai aparecer nas
          listas. A cor se troca logo abaixo, nas seis amostras da série.
        */}
        <div className="flex flex-col gap-3">
          <Campo rotulo="Nome" obrigatorio erro={erro('nome')}>
            {(props) => (
              <span className="flex items-center gap-2.5">
                <EmblemaDeEvento nome={nomeParaCor} cor={rascunho.cor} tamanho="grande" />
                <Entrada
                  {...props}
                  {...campo('nome')}
                  autoFocus
                  // Seleciona tudo ao focar: na duplicação semanal, o nome muda
                  // inteiro ("Sexta 12" vira "Sexta 19").
                  onFocus={(evento) => evento.currentTarget.select()}
                  placeholder="Sexta Baile"
                />
              </span>
            )}
          </Campo>
          <SeletorDeCorEmLinha
            nome={nomeParaCor}
            cor={rascunho.cor}
            aoEscolher={(cor) => setRascunho((atual) => ({ ...atual, cor }))}
          />
        </div>

        {/*
          Local é cadastro. Escolher um com capacidade preenche a do evento
          quando ela está VAZIA — nunca sobrescreve: a lotação do evento pode
          ser menor que a da casa.

          "Cadastrar local" abre o formulário de local POR CIMA deste, e o
          local salvo já volta escolhido. Antes a ajuda mandava para Cadastros,
          e quem criava a primeira festa de uma conta nova — sem casa nenhuma
          cadastrada — saía do formulário e perdia o que tinha digitado.
        */}
        <Campo rotulo="Local">
          {(props) => (
            <span className="flex gap-2">
              <span className="relative flex min-w-0 flex-1">
                <IconeLocal className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-4 -translate-y-1/2 text-tinta3" />
                <Selecao
                  {...props}
                  valor={rascunho.localId || 'sem-local'}
                  aoMudar={(valor) => {
                    const localId = valor === 'sem-local' ? '' : valor
                    escolherLocal(localId, locais.find((item) => item.id === localId))
                  }}
                  opcoes={[
                    {
                      valor: 'sem-local',
                      rotulo: locais.length === 0 ? 'Nenhum local cadastrado ainda' : 'Sem local definido',
                    },
                    ...locais.map((item) => ({
                      valor: item.id,
                      rotulo: item.capacidade
                        ? `${item.nome} · ${item.capacidade.toLocaleString('pt-BR')} lugares`
                        : item.nome,
                    })),
                  ]}
                  className="pl-10"
                />
              </span>
              {podeCadastrar ? (
                <Botao
                  variante="secundario"
                  className="!h-11.5 shrink-0"
                  onClick={() => setCadastrandoLocal(true)}
                >
                  <IconeMais className="size-4" />
                  <span className="hidden sm:inline">Cadastrar local</span>
                  <span className="sm:hidden">Novo</span>
                </Botao>
              ) : null}
            </span>
          )}
        </Campo>

        <div className="flex flex-col gap-2">
          <LinhaDeCampos>
            <Campo rotulo="Início" obrigatorio erro={erro('dataInicioLocal')}>
              {(props) => (
                <Entrada {...props} type="datetime-local" {...campo('dataInicioLocal')} className="num" />
              )}
            </Campo>
            <Campo
              rotulo="Fim"
              obrigatorio
              detalhe={duracao && duracao.diasAMais > 0 ? <Selo tom="violeta">+{plural(duracao.diasAMais, 'dia', 'dias')}</Selo> : null}
              erro={erro('dataFimLocal')}
            >
              {(props) => (
                <Entrada {...props} type="datetime-local" {...campo('dataFimLocal')} className="num" />
              )}
            </Campo>
          </LinhaDeCampos>
          {duracao ? <p className="text-xs text-tinta3">{duracao.frase}</p> : null}
        </div>

        {/*
          A situação só aparece ao EDITAR: criar pede uma decisão que ainda não
          foi tomada. Cancelado sai das somas sem apagar nada — por isso cancelar
          é um status, e não um botão de excluir.
        */}
        {editando ? (
          <div className="flex flex-col gap-2">
            <span className="rotulo">Situação</span>
            <div role="radiogroup" aria-label="Situação do evento" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(Object.keys(ROTULO_STATUS) as StatusEvento[]).map((status) => {
                const escolhido = rascunho.status === status
                return (
                  <button
                    key={status}
                    type="button"
                    role="radio"
                    aria-checked={escolhido}
                    onClick={() => setRascunho((atual) => ({ ...atual, status }))}
                    className={cn(
                      'flex h-11 items-center justify-center gap-2 rounded-[var(--raio)] border text-sm font-medium transition-colors',
                      escolhido
                        ? COR_DA_SITUACAO[status]
                        : 'border-linha-forte text-tinta2 hover:border-[color-mix(in_oklab,var(--linha-forte)_60%,white)] hover:text-tinta',
                    )}
                  >
                    <span aria-hidden className={cn('size-[6px] rounded-full', PONTO_DA_SITUACAO[status])} />
                    {ROTULO_STATUS[status]}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-tinta3">
              {rascunho.status === 'cancelado'
                ? 'Cancelado sai das somas do Início e do Comparativo, sem apagar o evento nem as contas.'
                : DESCRICAO_STATUS[rascunho.status]}
            </p>
          </div>
        ) : null}

        <LinhaDeCampos>
          <Campo rotulo="Capacidade" ajuda="Usada no ponto de equilíbrio." erro={erro('capacidade')}>
            {(props) => (
              <EntradaValor
                {...props}
                sufixo="pessoas"
                inputMode="numeric"
                {...campo('capacidade')}
                placeholder={localEscolhido?.capacidade ? String(localEscolhido.capacidade) : '0'}
              />
            )}
          </Campo>
          <span aria-hidden />
        </LinhaDeCampos>

        {/* Permite Enter salvar sem precisar de botão visível duplicado. */}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>

      {cadastrandoLocal ? (
        <FormularioDeLocal
          local={null}
          aoFechar={() => setCadastrandoLocal(false)}
          aoSalvar={(salvo) => {
            // Entra no cache já, para o seletor mostrar o nome sem esperar a
            // nova busca que a invalidação dispara.
            clienteDeQuery.setQueryData<LocalVisivel[]>(['locais'], (atuais) => [
              ...(atuais ?? []).filter((item) => item.id !== salvo.id),
              salvo,
            ])
            escolherLocal(salvo.id, salvo)
            setCadastrandoLocal(false)
          }}
        />
      ) : null}
    </Modal>
  )
}

const COR_DA_SITUACAO: Record<StatusEvento, string> = {
  rascunho: 'border-[rgba(143,138,172,0.5)] bg-[rgba(143,138,172,0.12)] text-tinta',
  planejado: 'border-atencao-borda bg-atencao-suave text-atencao',
  confirmado: 'border-violeta-borda bg-violeta-suave text-violeta',
  realizado: 'border-acento-borda bg-acento-suave text-acento',
  cancelado: 'border-critico-borda bg-critico-suave text-critico',
}

const PONTO_DA_SITUACAO: Record<StatusEvento, string> = {
  rascunho: 'bg-tinta3',
  planejado: 'bg-atencao',
  confirmado: 'bg-violeta',
  realizado: 'bg-acento',
  cancelado: 'bg-critico',
}

const DIAS_POR_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']
const MESES_POR_EXTENSO = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

/**
 * "Dura 7 horas. Como vira o dia, a festa conta no sábado, 17 de outubro."
 *
 * Aritmética sobre a HORA DE PAREDE digitada ('2026-10-17T23:00'), sem fuso: a
 * duração entre dois horários locais é a mesma em qualquer fuso, e o dia em que
 * a festa conta é o do início (lib/dates.ts). Nada aqui decide fuso.
 */
function descreverDuracao(
  inicio: string,
  fim: string,
): { frase: string; diasAMais: number } | null {
  const [diaInicio, horaInicio] = inicio.split('T')
  const [diaFim, horaFim] = fim.split('T')
  if (!diaInicio || !horaInicio || !diaFim || !horaFim) return null
  const paraMinutos = (dia: string, hora: string) => {
    const [ano, mes, d] = dia.split('-').map(Number)
    const [h, m] = hora.split(':').map(Number)
    return Date.UTC(ano ?? 0, (mes ?? 1) - 1, d ?? 1, h ?? 0, m ?? 0) / 60_000
  }
  const minutos = paraMinutos(diaFim, horaFim) - paraMinutos(diaInicio, horaInicio)
  if (minutos <= 0) return null
  const diasAMais = Math.round((paraMinutos(diaFim, '00:00') - paraMinutos(diaInicio, '00:00')) / 1440)
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  const duracao = `Dura ${plural(horas, 'hora', 'horas')}${resto ? ` e ${resto} min` : ''}.`
  if (diasAMais === 0) return { frase: duracao, diasAMais }
  const [ano, mes, dia] = diaInicio.split('-').map(Number)
  const semana = new Date(Date.UTC(ano ?? 0, (mes ?? 1) - 1, dia ?? 1)).getUTCDay()
  return {
    frase: `${duracao} Como vira o dia, a festa conta ${semana === 0 || semana === 6 ? 'no' : 'na'} ${DIAS_POR_EXTENSO[semana]}, ${dia} de ${MESES_POR_EXTENSO[(mes ?? 1) - 1]}.`,
    diasAMais,
  }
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
  }
}
