'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { useAvisos } from '@/components/ui/avisos'
import { Etiqueta, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, EntradaValor } from '@/components/ui/campo'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import { IconeAlerta, IconeCalendario, IconeConfere } from '@/components/ui/icones'
import { EmblemaDeEvento, PontoDeCategoria } from '@/components/ui/identidade'
import { buscar, criar, mensagemDoErro } from '@/lib/http'
import { distanciaEmDias, formatarDataCurta, somarDias } from '@/lib/dates'
import { centavosDeTexto, formatarBRL, somarLista, textoDeCentavos } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { valorAReceber } from '@/modules/receitas/domain/recebimento'
import type { ContaAReceber, ReceitaVisivel } from '@/modules/receitas/types'

/**
 * O espelho de Contas a pagar: o dinheiro que a produtora está esperando.
 *
 * Só entra aqui a receita com DATA. Toda receita sem data continua sendo o que
 * sempre foi, dinheiro que entrou na hora, e por isso quem nunca vende a prazo
 * não ganha fila nenhuma para cuidar.
 *
 * "Caiu" pede o valor porque ele costuma ser outro: a plataforma repassa líquido,
 * e o número certo é o do extrato.
 */
export function FilaDeRecebimento({
  inicial,
  hoje,
  podeEditar,
  alternador,
}: {
  inicial: ContaAReceber[]
  hoje: string
  podeEditar: boolean
  alternador: React.ReactNode
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.aReceber()
  const [abrindo, setAbrindo] = useState<string | null>(null)

  const { data: contas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ContaAReceber[]>('/api/receitas/a-receber'),
    initialData: inicial,
  })

  const marcarCaiu = useMutation({
    mutationFn: ({ conta, valorCentavos, dia }: { conta: ContaAReceber; valorCentavos: number; dia: string }) =>
      criar<ReceitaVisivel>(`/api/receitas/${conta.id}/recebimento`, { valorCentavos, dia }),
    onMutate: async ({ conta }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ContaAReceber[]>(chave)
      clienteDeQuery.setQueryData<ContaAReceber[]>(chave, (atual) =>
        (atual ?? []).filter((linha) => linha.id !== conta.id),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui registrar o recebimento', mensagemDoErro(erro))
    },
    onSuccess: (_salva, { conta }) => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.receitasDoEvento(conta.eventoId) })
      clienteDeQuery.invalidateQueries({ queryKey: chaves.resumoDoEvento(conta.eventoId) })
    },
    onSettled: () => clienteDeQuery.invalidateQueries({ queryKey: chave }),
  })

  const atrasadas = contas.filter((conta) => conta.recebeEm < hoje)
  const limite = somarDias(hoje, 7)
  const naSemana = contas.filter((conta) => conta.recebeEm >= hoje && conta.recebeEm <= limite)

  const porData = useMemo(() => {
    const grupos: Array<{ data: string; itens: ContaAReceber[] }> = []
    for (const conta of contas) {
      const ultimo = grupos.at(-1)
      if (ultimo?.data === conta.recebeEm) ultimo.itens.push(conta)
      else grupos.push({ data: conta.recebeEm, itens: [conta] })
    }
    return grupos
  }, [contas])

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Contas a receber"
        apoio={
          contas.length === 0
            ? 'Nenhum dinheiro a caminho.'
            : `${plural(contas.length, 'valor a caminho', 'valores a caminho')}.`
        }
        acoes={
          <Vidro className="flex items-center gap-6 px-5 py-3">
            <span className="flex flex-col gap-0.5">
              <span className="rotulo !text-2xs">A receber</span>
              <Valor
                centavos={somarLista(contas.map(valorAReceber))}
                previsto
                className="cifra text-lg"
              />
            </span>
            <span aria-hidden className="h-8 w-px bg-linha" />
            <span className="flex flex-col gap-0.5">
              <span className="rotulo !text-2xs">Em 7 dias</span>
              <Valor
                centavos={somarLista(naSemana.map(valorAReceber))}
                className="cifra text-lg text-tinta-forte"
              />
            </span>
          </Vidro>
        }
      />

      {alternador}

      {atrasadas.length > 0 ? (
        <FaixaDeAviso tom="critico" icone={<IconeAlerta />}>
          <span>
            {plural(atrasadas.length, 'valor passou', 'valores passaram')} da data e{' '}
            {atrasadas.length === 1 ? 'não caiu' : 'não caíram'}, no total de{' '}
            <Valor
              centavos={somarLista(atrasadas.map(valorAReceber))}
              className="font-semibold"
            />
            . Vale cobrar.
          </span>
        </FaixaDeAviso>
      ) : null}

      <section className="solido rounded-[var(--raio-grande)]">
        {contas.length === 0 ? (
          <Vazio
            icone={<IconeCalendario />}
            titulo="Nada a receber"
            descricao="Vendeu e o dinheiro só cai depois? Na aba Receitas do evento, clique na situação da linha e diga quando ele cai."
          />
        ) : (
          porData.map((grupo) => {
            const atrasado = grupo.data < hoje
            return (
              <div key={grupo.data}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-linha-sutil bg-white/[0.02] px-5 py-3">
                  <span className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-tinta-forte">
                      {atrasado ? 'Era para cair' : 'Cai'} {formatarDataCurta(grupo.data)}
                    </span>
                    <Etiqueta tom={atrasado ? 'negativo' : 'violeta'} comPonto>
                      {distanciaEmDias(grupo.data, hoje)}
                    </Etiqueta>
                  </span>
                  <span className="text-xs text-tinta3">
                    {plural(grupo.itens.length, 'valor', 'valores')} ·{' '}
                    <Valor
                      centavos={somarLista(grupo.itens.map(valorAReceber))}
                      className="font-semibold text-tinta-forte"
                    />
                  </span>
                </div>
                <ul>
                  {grupo.itens.map((conta) => (
                    <LinhaAReceber
                      key={conta.id}
                      conta={conta}
                      hoje={hoje}
                      podeEditar={podeEditar}
                      aberta={abrindo === conta.id}
                      aoAbrir={() => setAbrindo(abrindo === conta.id ? null : conta.id)}
                      aoConfirmar={(valorCentavos, dia) => {
                        marcarCaiu.mutate({ conta, valorCentavos, dia })
                        setAbrindo(null)
                      }}
                    />
                  ))}
                </ul>
              </div>
            )
          })
        )}
      </section>
    </Rota>
  )
}

function LinhaAReceber({
  conta,
  hoje,
  podeEditar,
  aberta,
  aoAbrir,
  aoConfirmar,
}: {
  conta: ContaAReceber
  hoje: string
  podeEditar: boolean
  aberta: boolean
  aoAbrir: () => void
  aoConfirmar: (valorCentavos: number, dia: string) => void
}) {
  const valor = valorAReceber(conta)

  return (
    <li className={cn('border-b border-linha-sutil last:border-0', aberta && 'bg-white/[0.02]')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
        <div className="min-w-0 flex-1 basis-56">
          <span className="block text-base font-semibold text-tinta-forte">{conta.descricao}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-tinta3">
            <PontoDeCategoria nome={conta.categoriaNome} cor={conta.categoriaCor} />
            {conta.categoriaNome}
            {conta.comprador ? ` · ${conta.comprador}` : null}
            <Link
              href={`/eventos/${conta.eventoId}`}
              className="inline-flex items-center gap-1.5 text-tinta2 hover:text-tinta"
            >
              <span aria-hidden>·</span>
              <EmblemaDeEvento nome={conta.eventoNome} cor={conta.eventoCor} tamanho="mini" />
              {conta.eventoNome}
            </Link>
          </span>
        </div>
        <span className="ml-auto flex shrink-0 items-center gap-4">
          <Valor centavos={valor} className="w-28 shrink-0 text-right text-md font-semibold text-tinta-forte" />
          {podeEditar ? (
            <Botao
              variante={aberta ? 'fantasma' : 'secundario'}
              tamanho="sm"
              onClick={aoAbrir}
              className="w-20 shrink-0"
            >
              {aberta ? 'Fechar' : 'Caiu'}
            </Botao>
          ) : null}
        </span>
      </div>
      {aberta ? (
        <RegistrarRecebimento valor={valor} hoje={hoje} aoCancelar={aoAbrir} aoConfirmar={aoConfirmar} />
      ) : null}
    </li>
  )
}

function RegistrarRecebimento({
  valor,
  hoje,
  aoCancelar,
  aoConfirmar,
}: {
  valor: number
  hoje: string
  aoCancelar: () => void
  aoConfirmar: (valorCentavos: number, dia: string) => void
}) {
  const [texto, setTexto] = useState(valor > 0 ? textoDeCentavos(valor) : '')
  const [dia, setDia] = useState(hoje)
  const [erro, setErro] = useState<string | undefined>()
  const centavos = centavosDeTexto(texto)
  const diferenca = centavos !== null && centavos > 0 ? valor - centavos : 0

  function confirmar() {
    if (centavos === null || centavos <= 0) {
      setErro('o valor recebido precisa ser maior que zero')
      return
    }
    aoConfirmar(centavos, dia)
  }

  return (
    <div className="mx-5 mb-4 rounded-[var(--raio-medio)] border border-linha bg-afundado px-5 py-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Quanto caiu" erro={erro}>
          {(props) => (
            <EntradaValor
              {...props}
              prefixo="R$"
              autoFocus
              value={texto}
              onChange={(evento) => {
                setTexto(evento.target.value)
                setErro(undefined)
              }}
            />
          )}
        </Campo>
        <Campo rotulo="Em que dia">
          {(props) => (
            <input
              {...props}
              type="date"
              value={dia}
              max={hoje}
              onChange={(evento) => setDia(evento.target.value || hoje)}
              className="num h-11.5 w-full rounded-[var(--raio)] border border-linha-forte bg-afundado px-3 text-sm text-tinta outline-none focus:border-[rgba(188,242,63,0.5)] focus:shadow-[0_0_0_3px_rgba(188,242,63,0.14)]"
            />
          )}
        </Campo>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-xs leading-relaxed text-tinta3">
          {diferenca > 0
            ? `Caiu ${formatarBRL(diferenca)} a menos. A receita da festa passa a ser o valor que caiu.`
            : 'Use o valor do extrato: a plataforma costuma repassar já sem a taxa.'}
        </p>
        <span className="flex items-center gap-2">
          <Botao variante="fantasma" onClick={aoCancelar}>
            Cancelar
          </Botao>
          <Botao variante="primario" onClick={confirmar}>
            <IconeConfere className="size-4" />
            Confirmar
          </Botao>
        </span>
      </div>
    </div>
  )
}
