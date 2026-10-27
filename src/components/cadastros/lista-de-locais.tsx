'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Selo, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { AreaDeTexto, Campo, Entrada } from '@/components/ui/campo'
import { IconeLocal, IconeMais } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, buscar, criar, mensagemDoErro, remover } from '@/lib/http'
import { cn, iniciais, plural } from '@/lib/ui'
import type { LocalVisivel } from '@/modules/locais/types'

/** O que a página calcula para cada casa — só agrupamento, nenhuma fórmula nova. */
export interface HistoricoDoLocal {
  realizados: number
  /** Média do resultado APURADO. null = nenhuma festa apurada ali ainda. */
  resultadoMedioCentavos: number | null
  proximo: { id: string; data: string; ehHoje: boolean; nome: string } | null
  ultimos: Array<{
    id: string
    data: string
    nome: string
    resultadoCentavos: number
    apurado: boolean
  }>
}

const SEM_HISTORICO: HistoricoDoLocal = {
  realizados: 0,
  resultadoMedioCentavos: null,
  proximo: null,
  ultimos: [],
}

/**
 * Locais (design system, tela Locais): um cartão por casa, com a capacidade e
 * o histórico — quantas festas, o resultado médio, a próxima e as últimas.
 *
 * Virou cadastro porque a mesma casa se repete em dezenas de eventos:
 * redigitar contraria o valor central do produto. O endereço e a observação
 * (alvará, carga e descarga) moram no formulário de edição, que é onde se vai
 * para copiá-los.
 */
export function ListaDeLocais({
  inicial,
  historico,
  podeEditar,
}: {
  inicial: LocalVisivel[]
  historico: Record<string, HistoricoDoLocal>
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [editando, setEditando] = useState<LocalVisivel | 'novo' | null>(null)

  const { data: locais = inicial } = useQuery({
    queryKey: ['locais', 'todos'],
    queryFn: () => buscar<LocalVisivel[]>('/api/locais?incluirInativos=true'),
    initialData: inicial,
  })

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: ['locais'] })
  }

  const alternarAtivo = useMutation({
    mutationFn: (local: LocalVisivel) =>
      atualizar<LocalVisivel>(`/api/locais/${local.id}`, { ativo: !local.ativo }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('Não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluido: boolean; desativado: boolean }>(`/api/locais/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativado) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'Local desativado',
          detalhe:
            'Ele aparece em eventos já cadastrados, então saiu da lista de seleção mas continua no histórico.',
        })
      }
    },
    onError: (erro) => avisos.falhou('Não consegui excluir', mensagemDoErro(erro)),
  })

  return (
    <Rota className="sm:pt-6">
      <CabecalhoDePagina
        titulo="Locais"
        apoio={`${plural(locais.length, 'local', 'locais')} · capacidade e histórico de cada casa`}
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={() => setEditando('novo')}>
              <IconeMais className="size-4" />
              Novo local
            </Botao>
          ) : null
        }
      />

      {locais.length === 0 ? (
        <section className="solido rounded-[var(--raio-grande)]">
          <Vazio
            icone={<IconeLocal />}
            titulo="Nenhum local cadastrado"
            descricao="Cadastre a casa, o galpão, o clube. O endereço fica junto, e a capacidade preenche a do evento sozinha."
            acao={
              podeEditar ? (
                <Botao variante="secundario" onClick={() => setEditando('novo')}>
                  Novo local
                </Botao>
              ) : null
            }
          />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {locais.map((local) => (
            <CartaoDeLocal
              key={local.id}
              local={local}
              historico={historico[local.id] ?? SEM_HISTORICO}
              podeEditar={podeEditar}
              aoEditar={() => setEditando(local)}
              aoAlternarAtivo={() => alternarAtivo.mutate(local)}
              aoExcluir={() => excluir.mutate(local.id)}
            />
          ))}
        </div>
      )}

      {editando ? (
        <FormularioDeLocal
          local={editando === 'novo' ? null : editando}
          aoFechar={() => setEditando(null)}
          aoSalvar={() => {
            invalidar()
            setEditando(null)
          }}
        />
      ) : null}
    </Rota>
  )
}

function CartaoDeLocal({
  local,
  historico,
  podeEditar,
  aoEditar,
  aoAlternarAtivo,
  aoExcluir,
}: {
  local: LocalVisivel
  historico: HistoricoDoLocal
  podeEditar: boolean
  aoEditar: () => void
  aoAlternarAtivo: () => void
  aoExcluir: () => void
}) {
  return (
    <article
      className={cn(
        'solido flex flex-col rounded-[var(--raio-grande)] px-6 pb-5 pt-5',
        !local.ativo && 'opacity-60',
      )}
    >
      <header className="flex items-center gap-3.5 border-b border-linha pb-5">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-[13px] border border-[rgba(184,179,206,0.32)] bg-[rgba(184,179,206,0.14)] text-sm font-bold text-[#b8b3ce]"
        >
          {iniciais(local.nome)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-lg font-semibold text-tinta-forte">{local.nome}</span>
            {!local.ativo ? <Etiqueta tom="apagado">Inativo</Etiqueta> : null}
          </span>
          <span className="block truncate text-xs text-tinta3">
            {local.capacidade
              ? `Capacidade de ${local.capacidade.toLocaleString('pt-BR')} pessoas`
              : 'Capacidade não informada'}
            {local.endereco ? ` · ${local.endereco}` : ''}
          </span>
        </span>
        <Menu
          titulo={local.nome}
          gatilho={
            <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${local.nome}`}>
              <IconeReticencias />
            </Botao>
          }
          itens={[
            { rotulo: 'Editar local', aoEscolher: aoEditar, desabilitado: !podeEditar },
            {
              rotulo: local.ativo ? 'Desativar' : 'Reativar',
              aoEscolher: aoAlternarAtivo,
              desabilitado: !podeEditar,
            },
            { rotulo: 'Excluir', aoEscolher: aoExcluir, perigo: true, desabilitado: !podeEditar },
          ]}
        />
      </header>

      <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-5 border-b border-linha py-5 sm:grid-cols-[auto_auto_1fr] sm:gap-x-10">
        <div className="flex flex-col gap-2">
          <dt className="rotulo">Realizados</dt>
          <dd className="num text-xl font-semibold text-tinta-forte">{historico.realizados}</dd>
        </div>
        <div className="flex flex-col gap-2">
          <dt className="rotulo">Resultado médio</dt>
          <dd>
            {historico.resultadoMedioCentavos === null ? (
              <span className="text-xl text-tinta3">—</span>
            ) : (
              <Valor centavos={historico.resultadoMedioCentavos} lucro className="cifra text-xl" />
            )}
          </dd>
        </div>
        <div className="col-span-2 flex min-w-0 flex-col gap-2 sm:col-span-1">
          <dt className="rotulo">Próximo</dt>
          <dd className="min-w-0">
            {historico.proximo ? (
              <Link href={`/eventos/${historico.proximo.id}`} className="group block min-w-0">
                <span className="flex min-h-6.5 items-center">
                  {historico.proximo.ehHoje ? (
                    <Selo tom="hoje">Hoje</Selo>
                  ) : (
                    <span className="num text-base font-semibold text-tinta-forte">
                      {historico.proximo.data}
                    </span>
                  )}
                </span>
                <span className="mt-1.5 block truncate text-xs text-tinta2 group-hover:underline">
                  {historico.proximo.nome}
                </span>
              </Link>
            ) : (
              <>
                <span className="block text-xl text-tinta3">—</span>
                <span className="mt-1 block text-xs text-tinta3">sem data marcada</span>
              </>
            )}
          </dd>
        </div>
      </dl>

      <div className="pt-5">
        <p className="rotulo mb-2">Últimos eventos</p>
        {historico.ultimos.length === 0 ? (
          <p className="py-2 text-sm leading-relaxed text-tinta3">
            Nenhum evento realizado aqui ainda.
            {historico.proximo
              ? ` O primeiro é o ${historico.proximo.nome}, em ${historico.proximo.data}.`
              : null}
          </p>
        ) : (
          <ul>
            {historico.ultimos.map((evento) => (
              <li key={evento.id} className="border-b border-linha-sutil last:border-0">
                <Link
                  href={`/eventos/${evento.id}`}
                  className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 py-2.5 hover:bg-white/[0.02]"
                >
                  <span className="num text-xs text-tinta3">{evento.data}</span>
                  <span className="truncate text-sm text-tinta">{evento.nome}</span>
                  <span className="flex items-baseline gap-1.5">
                    {!evento.apurado ? <span className="text-2xs text-tinta3">previsto</span> : null}
                    <Valor
                      centavos={evento.resultadoCentavos}
                      lucro={evento.apurado}
                      previsto={!evento.apurado}
                      className="text-sm font-semibold"
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  )
}

/** Criar e editar local: nome, capacidade, endereço e observação. */
function FormularioDeLocal({
  local,
  aoFechar,
  aoSalvar,
}: {
  local: LocalVisivel | null
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const avisos = useAvisos()
  const [nome, setNome] = useState(local?.nome ?? '')
  const [capacidade, setCapacidade] = useState(local?.capacidade?.toString() ?? '')
  const [endereco, setEndereco] = useState(local?.endereco ?? '')
  const [observacoes, setObservacoes] = useState(local?.observacoes ?? '')
  const [erro, setErro] = useState<string | undefined>()

  const salvar = useMutation({
    mutationFn: () => {
      const dados = {
        nome: nome.trim(),
        capacidade: capacidade.trim() === '' ? null : Number(capacidade),
        endereco: endereco.trim() || null,
        observacoes: observacoes.trim() || null,
      }
      return local
        ? atualizar<LocalVisivel>(`/api/locais/${local.id}`, dados)
        : criar<LocalVisivel>('/api/locais', dados)
    },
    onSuccess: aoSalvar,
    onError: (falha) => avisos.falhou('Não consegui salvar o local', mensagemDoErro(falha)),
  })

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={local ? 'Editar local' : 'Novo local'}
      descricao={local?.nome ?? 'A casa, o galpão, o clube'}
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primario"
            carregando={salvar.isPending}
            onClick={() => {
              if (!nome.trim()) {
                setErro('dê um nome ao local')
                return
              }
              salvar.mutate()
            }}
          >
            Salvar local
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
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
                placeholder="Ex.: Galpão 7"
              />
            )}
          </Campo>
          <Campo rotulo="Capacidade" ajuda="Sugere a do evento.">
            {(props) => (
              <Entrada
                {...props}
                type="number"
                inputMode="numeric"
                min={0}
                value={capacidade}
                onChange={(evento) => setCapacidade(evento.target.value)}
                className="num text-right"
              />
            )}
          </Campo>
        </div>
        <Campo rotulo="Endereço">
          {(props) => (
            <Entrada
              {...props}
              value={endereco}
              onChange={(evento) => setEndereco(evento.target.value)}
              placeholder="Rua, número — bairro, cidade"
            />
          )}
        </Campo>
        <Campo rotulo="Observação" detalhe="alvará, horário limite, carga e descarga">
          {(props) => (
            <AreaDeTexto
              {...props}
              value={observacoes}
              onChange={(evento) => setObservacoes(evento.target.value)}
              placeholder="Som tem que parar às 23h por alvará. Carga pela lateral até 22h."
            />
          )}
        </Campo>
      </div>
    </Modal>
  )
}
