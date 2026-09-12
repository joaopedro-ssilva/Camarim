'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { BarraDeFiltros, CabecalhoDePagina } from '@/components/layout/cabecalho'
import { useAtalho } from '@/components/ui/atalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Botao } from '@/components/ui/botao'
import { IconeChevron, IconeComparativo } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { FiltroSimples } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { Entrada } from '@/components/ui/campo'
import { formatarDataCurta, formatarHora } from '@/lib/dates'
import { criar, mensagemDoErro } from '@/lib/http'
import { formatarPercentual } from '@/lib/money'
import { chaves } from '@/lib/query'
import { buscar } from '@/lib/http'
import { cn, plural } from '@/lib/ui'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS, type StatusEvento } from '@/modules/eventos/schema'
import type { EventoNaLista } from '@/modules/eventos/types'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'
import { FormularioDeEvento } from './formulario-de-evento'

type Ordenacao = 'data' | 'resultado' | 'margem'

/**
 * Lista de eventos.
 *
 * Regra de aceite da seção 9 aplicada aqui: depois do carregamento inicial,
 * NADA nesta tela mostra indicador de carregamento. Busca, filtro de status e
 * ordenação são estado local sobre a lista já em memória. Só criar e duplicar
 * vão ao servidor, e ambos com feedback no próprio botão.
 *
 * A tabela segue o desenho do Início: cabeçalho de coluna em caixa alta curta,
 * colunas de metadado com `w-px whitespace-nowrap` e só a coluna EVENTO com
 * `w-full`, para que o nome seja o último dado a ser cortado e não o primeiro.
 * No celular a tabela vira lista empilhada — rolagem lateral esconderia
 * justamente a coluna de resultado.
 */
export function ListaDeEventos({
  inicial,
  timezone,
  podeEditar,
  abrirFormulario = false,
}: {
  inicial: EventoNaLista[]
  timezone: string
  podeEditar: boolean
  /** Intencao vinda do atalho N do inicio, lida no servidor. */
  abrirFormulario?: boolean
}) {
  const router = useRouter()
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [busca, setBusca] = useState('')
  const [status, setStatus] = useState<StatusEvento | 'todos'>('todos')
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('data')
  const [formularioAberto, setFormularioAberto] = useState(abrirFormulario)
  const [duplicando, setDuplicando] = useState<EventoNaLista | null>(null)

  // O mesmo N do início, agora sem viagem ao servidor: já estamos na tela certa.
  useAtalho('n', () => setFormularioAberto(true), {
    descricao: 'Criar evento',
    ativo: podeEditar && !formularioAberto && !duplicando,
  })

  const { data: eventos = inicial } = useQuery({
    queryKey: chaves.eventos(),
    // A API devolve JSON, onde Date virou string: reidrata antes de guardar
    // no cache, para o componente nunca ver os dois formatos. Ver lib/wire.ts.
    queryFn: async () =>
      (await buscar<EventoNaListaSerializado[]>('/api/eventos')).map(reidratarEvento),
    initialData: inicial,
  })

  const arquivar = useMutation({
    mutationFn: (evento: EventoNaLista) =>
      criar<{ arquivado: boolean }>(`/api/eventos/${evento.id}/arquivar`, {}),
    // Otimista: a linha some na hora. Se o servidor recusar, ela volta e o
    // aviso explica o motivo (seção 9).
    onMutate: async (evento) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.eventos() })
      const anterior = clienteDeQuery.getQueryData<EventoNaLista[]>(chaves.eventos())
      clienteDeQuery.setQueryData<EventoNaLista[]>(chaves.eventos(), (atual) =>
        (atual ?? []).filter((item) => item.id !== evento.id),
      )
      return { anterior }
    },
    onError: (erro, _evento, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chaves.eventos(), contexto.anterior)
      avisos.falhou('Não consegui arquivar', mensagemDoErro(erro))
    },
  })

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const filtrados = eventos.filter((evento) => {
      if (status !== 'todos' && evento.status !== status) return false
      if (termo === '') return true
      return (
        evento.nome.toLowerCase().includes(termo) ||
        (evento.localNome ?? '').toLowerCase().includes(termo)
      )
    })

    return [...filtrados].sort((a, b) => {
      if (ordenacao === 'resultado') return b.realizado.resultado - a.realizado.resultado
      if (ordenacao === 'margem') return b.realizado.margemBps - a.realizado.margemBps
      return b.dataInicio.valueOf() - a.dataInicio.valueOf()
    })
  }, [eventos, busca, status, ordenacao])

  /**
   * O "a pagar" do cabeçalho, e ele NÃO é a soma da lista visível.
   *
   * Cancelado e arquivado ficam fora de qualquer agregação (seção 7), e este
   * total estava somando tudo que aparecia na tela. Com um evento cancelado de
   * porte grande, o cabeçalho anunciava dívida que não existe — a festa não vai
   * acontecer e os custos dela não vão ser pagos.
   *
   * A lista continua MOSTRANDO cancelado, de propósito: é para isso que existe
   * o filtro de status. O que não pode é entrar na conta.
   *
   * O bug era invisível até a seed passar a ter um evento cancelado. Ficam as
   * duas lições: agregado da tela precisa da mesma regra de domínio que o
   * servidor usa, e seed sem caso de borda é seed que esconde bug.
   */
  const totalEmAberto = useMemo(
    () =>
      visiveis
        .filter(entraNasAgregacoes)
        .reduce((soma, evento) => soma + evento.custosPendentesCentavos, 0),
    [visiveis],
  )

  return (
    <div className="mx-auto w-full max-w-rota">
      <CabecalhoDePagina
        titulo="Eventos"
        apoio={
          <>
            {plural(visiveis.length, 'evento', 'eventos')}
            {totalEmAberto > 0 ? (
              <>
                {' · '}
                <Valor centavos={totalEmAberto} className="text-xs" /> a pagar
              </>
            ) : null}
          </>
        }
        acoes={
          <>
            <Botao variante="fantasma" comoFilho>
              <Link href="/comparativo">
                <IconeComparativo className="size-4" />
                Comparar
              </Link>
            </Botao>
            {podeEditar ? (
              <Botao variante="primario" tecla="N" onClick={() => setFormularioAberto(true)}>
                Criar evento
              </Botao>
            ) : null}
          </>
        }
      />

      <BarraDeFiltros>
        <Entrada
          type="search"
          placeholder="Buscar por nome ou local"
          aria-label="Buscar evento"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
          className="h-9 w-full max-w-64 text-sm"
        />
        <FiltroSimples
          rotulo="Status"
          valor={status}
          aoMudar={(valor) => setStatus(valor as StatusEvento | 'todos')}
          opcoes={[
            { valor: 'todos', rotulo: 'Todos os status' },
            { valor: 'planejado', rotulo: 'Planejado' },
            { valor: 'confirmado', rotulo: 'Confirmado' },
            { valor: 'realizado', rotulo: 'Realizado' },
            { valor: 'cancelado', rotulo: 'Cancelado' },
          ]}
        />
        <FiltroSimples
          rotulo="Ordenar por"
          valor={ordenacao}
          aoMudar={(valor) => setOrdenacao(valor as Ordenacao)}
          opcoes={[
            { valor: 'data', rotulo: 'Mais recentes' },
            { valor: 'resultado', rotulo: 'Maior resultado' },
            { valor: 'margem', rotulo: 'Maior margem' },
          ]}
        />
      </BarraDeFiltros>

      {visiveis.length === 0 ? (
        <Vazio
          titulo={eventos.length === 0 ? 'Nenhum evento ainda' : 'Nada com esse filtro'}
          descricao={
            eventos.length === 0
              ? 'Crie o primeiro evento. No próximo, é só duplicar este e ajustar a data.'
              : 'Mude a busca ou o status para ver outros eventos.'
          }
          acao={
            eventos.length === 0 && podeEditar ? (
              <Botao variante="primario" onClick={() => setFormularioAberto(true)}>
                Criar evento
              </Botao>
            ) : null
          }
        />
      ) : (
        <section className="px-4 py-5 sm:px-6">
          <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
            {/* Celular: cartão por evento. Mesmo dado, outra interface. */}
            <ul className="md:hidden">
              {visiveis.map((evento) => (
                <CartaoDeEvento key={evento.id} evento={evento} timezone={timezone} />
              ))}
            </ul>

            <table className="linhas-alternadas hidden w-full border-collapse md:table">
              <thead>
                <tr className="border-b border-linha bg-afundado text-2xs uppercase tracking-[0.11em] text-tinta3">
                  <th className="w-full px-4 py-2 text-left font-medium">Evento</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-left font-medium">Quando</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-right font-medium">
                    Receita
                  </th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-right font-medium">Custo</th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-right font-medium">
                    Resultado
                  </th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-right font-medium">
                    Margem
                  </th>
                  <th className="w-px whitespace-nowrap px-3 py-2 text-right font-medium">
                    Público
                  </th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {visiveis.map((evento) => (
                  <LinhaDeEvento
                    key={evento.id}
                    evento={evento}
                    timezone={timezone}
                    podeEditar={podeEditar}
                    aoDuplicar={() => setDuplicando(evento)}
                    aoArquivar={() => arquivar.mutate(evento)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formularioAberto ? (
        <FormularioDeEvento
          aberto
          aoFechar={() => setFormularioAberto(false)}
          aoSalvar={(evento) => {
            setFormularioAberto(false)
            router.push(`/eventos/${evento.id}`)
          }}
        />
      ) : null}

      {duplicando ? (
        <FormularioDeEvento
          aberto
          origem={duplicando}
          aoFechar={() => setDuplicando(null)}
          aoSalvar={(evento) => {
            setDuplicando(null)
            router.push(`/eventos/${evento.id}`)
          }}
        />
      ) : null}
    </div>
  )
}

function LinhaDeEvento({
  evento,
  timezone,
  podeEditar,
  aoDuplicar,
  aoArquivar,
}: {
  evento: EventoNaLista
  timezone: string
  podeEditar: boolean
  aoDuplicar: () => void
  aoArquivar: () => void
}) {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado

  return (
    <tr
      className={cn(
        'group border-b border-linha-sutil last:border-0',
        'transition-colors duration-[var(--dur-1)] hover:bg-realce/70',
      )}
    >
      <td className="px-4 py-2.5">
        <Link
          href={`/eventos/${evento.id}`}
          className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
        >
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} />
          <span className="min-w-0">
            <span className="flex items-center gap-2">
              <span className="truncate text-sm text-tinta group-hover:underline">
                {evento.nome}
              </span>
              <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
                {ROTULO_STATUS[evento.status]}
              </Etiqueta>
            </span>
            {evento.localNome ? (
              <span className="block truncate text-xs text-tinta3">{evento.localNome}</span>
            ) : null}
          </span>
        </Link>
      </td>
      <td className="num whitespace-nowrap px-3 py-2.5 text-sm text-tinta2">
        {formatarDataCurta(evento.dataInicio, timezone)}
        <span className="ml-1.5 text-tinta3">{formatarHora(evento.dataInicio, timezone)}</span>
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.receitaBruta} semSimbolo className="text-sm text-tinta2" />
      </td>
      <td className="whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.custoTotal} semSimbolo className="text-sm text-tinta2" />
      </td>
      <td className="coluna-valor whitespace-nowrap px-3 py-2.5 text-right">
        <Valor centavos={cenario.resultado} destacado lucro semSimbolo className="text-sm" />
        {!evento.temRealizado ? (
          <span className="block text-2xs text-tinta3">orçado</span>
        ) : null}
      </td>
      <td
        className={cn(
          'num whitespace-nowrap px-3 py-2.5 text-right text-sm',
          cenario.margemBps < 0 ? 'valor-negativo' : 'text-tinta2',
        )}
      >
        {cenario.receitaLiquida === 0 ? '—' : formatarPercentual(cenario.margemBps, 1)}
      </td>
      <td className="num whitespace-nowrap px-3 py-2.5 text-right text-sm text-tinta2">
        {evento.publicoTotal > 0 ? evento.publicoTotal.toLocaleString('pt-BR') : '—'}
      </td>
      <td className="pr-3">
        <span
          className={cn(
            'flex items-center justify-end gap-0.5',
            'opacity-0 transition-opacity duration-[var(--dur-1)]',
            'group-hover:opacity-100 group-focus-within:opacity-100',
          )}
        >
          <Menu
            gatilho={
              <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${evento.nome}`}>
                <IconeReticencias />
              </Botao>
            }
            itens={[
              {
                rotulo: 'Duplicar evento',
                aoEscolher: aoDuplicar,
                desabilitado: !podeEditar,
                motivo: 'seu papel não permite criar eventos',
              },
              {
                rotulo: 'Arquivar',
                aoEscolher: aoArquivar,
                perigo: true,
                desabilitado: !podeEditar,
              },
            ]}
          />
        </span>
      </td>
    </tr>
  )
}

function CartaoDeEvento({ evento, timezone }: { evento: EventoNaLista; timezone: string }) {
  const cenario = evento.temRealizado ? evento.realizado : evento.orcado

  return (
    <li className="border-b border-linha-sutil last:border-0">
      <Link
        href={`/eventos/${evento.id}`}
        className="block px-4 py-3 transition-colors duration-[var(--dur-1)] active:bg-realce"
      >
        <div className="flex items-start justify-between gap-3">
          <EmblemaDeEvento nome={evento.nome} cor={evento.cor} className="mt-0.5" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm text-tinta">{evento.nome}</span>
            <span className="num mt-0.5 block text-xs text-tinta3">
              {formatarDataCurta(evento.dataInicio, timezone)}
              <span className="mx-1.5 text-tinta3/50">|</span>
              {formatarHora(evento.dataInicio, timezone)}
              {evento.localNome ? ` · ${evento.localNome}` : ''}
            </span>
          </span>
          <span className="shrink-0 text-right">
            <Valor centavos={cenario.resultado} destacado lucro className="text-sm" />
            {!evento.temRealizado ? (
              <span className="block text-2xs text-tinta3">orçado</span>
            ) : null}
          </span>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
            {ROTULO_STATUS[evento.status]}
          </Etiqueta>
          {evento.custosPendentes > 0 ? (
            <span className="text-xs text-atencao">
              {plural(evento.custosPendentes, 'conta em aberto', 'contas em aberto')}
            </span>
          ) : null}
          <IconeChevron className="ml-auto size-4 shrink-0 text-tinta3" />
        </div>
      </Link>
    </li>
  )
}
