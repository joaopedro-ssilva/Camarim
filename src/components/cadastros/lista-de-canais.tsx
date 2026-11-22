'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Barra, Etiqueta, Valor, Vazio, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import {
  IconeIngresso,
  IconeLista,
  IconeMais,
  IconeMegafone,
  IconePorta,
} from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { Modal } from '@/components/ui/modal'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { useAvisos } from '@/components/ui/avisos'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { atualizar, buscar, criar, mensagemDoErro, remover, substituir } from '@/lib/http'
import { formatarBRL, formatarPercentual, razaoEmBps } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { ROTULO_TIPO_CANAL, type TipoCanal } from '@/modules/canais/schema'
import type { CanalVisivel } from '@/modules/canais/types'

/** O resumo do mês que a página calcula com os services donos de cada dado. */
export interface ResumoDosCanais {
  nomeDoMes: string
  pagantes: number
  eventosApurados: number
  bilheteriaCentavos: number
  ticketMedioCentavos: number
  taxasCentavos: number
  /** Σ do recebido por algum canal de venda no mês. Base da participação. */
  vendidoPorCanalCentavos: number
  porCanal: Record<string, { recebidoCentavos: number; lancamentos: number }>
}

/**
 * Canais (design system, tela Canais): de onde vem cada pagante e quanto cada
 * canal custa.
 *
 * Dois tipos: VENDA (ingresso online, porta, lista de promoter) traz receita e
 * pode cobrar taxa; DIVULGAÇÃO (Instagram) serve ao cronograma da campanha e
 * não vende. A receita chega ao canal pela venda externa, que escolhe o canal.
 */
export function ListaDeCanais({
  inicial,
  resumo,
  podeEditar,
}: {
  inicial: CanalVisivel[]
  resumo: ResumoDosCanais
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [editando, setEditando] = useState<CanalVisivel | 'novo' | null>(null)
  const [arrastando, setArrastando] = useState<number | null>(null)

  const { data: todosOsCanais = inicial } = useQuery({
    queryKey: chaves.canais(),
    queryFn: () => buscar<CanalVisivel[]>('/api/canais?incluirInativos=true'),
    initialData: inicial,
  })
  const pendentes = usePendentesDeExclusao()
  const canais = todosOsCanais.filter((canal) => !pendentes.has(canal.id))

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chaves.canais() })
  }

  // Sem uso, some com Desfazer. Em uso, o servidor desativa e o aviso diz por quê.
  const excluirComDesfazer = useExclusaoComDesfazer<CanalVisivel>({
    chave: chaves.canais(),
    url: (id) => `/api/canais/${id}`,
    descrever: (canal) => canal.nome,
    depois: invalidar,
  })

  const alternarAtivo = useMutation({
    mutationFn: (canal: CanalVisivel) =>
      atualizar<CanalVisivel>(`/api/canais/${canal.id}`, { ativo: !canal.ativo }),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('Não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) =>
      remover<{ excluido: boolean; desativado: boolean }>(`/api/canais/${id}`),
    onSuccess: (resultado) => {
      invalidar()
      if (resultado.desativado) {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'Canal desativado',
          detalhe: 'Há posts ou receitas nele, então saiu da lista mas o histórico continua.',
        })
      }
    },
    onError: (erro) => avisos.falhou('Não consegui excluir', mensagemDoErro(erro)),
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/canais/ordem', { ids }),
    onError: (erro) => {
      invalidar()
      avisos.falhou('Não consegui reordenar', mensagemDoErro(erro))
    },
  })

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...canais]
    const [movido] = reordenados.splice(arrastando, 1)
    if (movido) reordenados.splice(destino, 0, movido)
    clienteDeQuery.setQueryData(chaves.canais(), reordenados)
    reordenar.mutate(reordenados.map((canal) => canal.id))
    setArrastando(null)
  }

  const deVenda = canais.filter(
    (canal) => canal.tipo === 'venda' && (resumo.porCanal[canal.id]?.recebidoCentavos ?? 0) > 0,
  )

  return (
    <Rota className="sm:pt-6">
      <CabecalhoDePagina
        titulo="Canais"
        apoio={`${plural(canais.length, 'canal', 'canais')} · de onde vem cada pagante`}
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={() => setEditando('novo')}>
              <IconeMais className="size-4" />
              Novo canal
            </Botao>
          ) : null
        }
      />

      <Vidro className="flex flex-col gap-5 px-7 py-6">
        {/* Três colunas só de @4xl: num tablet, uma cifra de cinco dígitos vazava da coluna. */}
        <dl className="grid gap-6 @4xl:grid-cols-3 @4xl:gap-0 @4xl:divide-x @4xl:divide-white/[0.08]">
          <Metrica rotulo={`Pagantes em ${resumo.nomeDoMes}`}>
            <span className="cifra text-2xl text-tinta-forte">
              {resumo.pagantes.toLocaleString('pt-BR')}
            </span>
            <span className="text-xs text-tinta2">
              em {plural(resumo.eventosApurados, 'evento apurado', 'eventos apurados')}
            </span>
          </Metrica>
          <Metrica rotulo="Ingressos vendidos">
            <Valor centavos={resumo.bilheteriaCentavos} lucro className="cifra text-2xl" />
            <span className="text-xs text-tinta2">
              ticket médio {resumo.ticketMedioCentavos > 0 ? formatarBRL(resumo.ticketMedioCentavos) : '—'}
            </span>
          </Metrica>
          {/*
            Esta cifra e INFORMATIVA e o rotulo tem de dizer isso. Ela e a soma
            da taxa de cada canal sobre o que aquele canal recebeu no mes, e nao
            entra no resultado de evento nenhum (DESAFIOS.md 1.37). Numero com
            cara de custo que nao aparece em nenhuma conta e da mesma familia de
            defeito que "Pago" significar duas coisas: parece contar e nao conta.
          */}
          <Metrica rotulo="Taxas e comissões">
            <Valor
              centavos={-resumo.taxasCentavos}
              className={cn('cifra text-2xl', resumo.taxasCentavos === 0 && 'text-tinta-forte')}
            />
            <span className="text-xs text-tinta2">
              {resumo.vendidoPorCanalCentavos > 0
                ? `${formatarPercentual(razaoEmBps(resumo.taxasCentavos, resumo.vendidoPorCanalCentavos), 1)} do que foi vendido`
                : 'nada vendido por canal no mês'}
            </span>
            <span className="text-2xs text-tinta3">
              referência: não é descontada do resultado do evento
            </span>
          </Metrica>
        </dl>

        {deVenda.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <span className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
              {deVenda.map((canal, indice) => (
                <span
                  key={canal.id}
                  title={canal.nome}
                  className={cn('h-full', TONS_DE_LIMA[indice % TONS_DE_LIMA.length])}
                  style={{
                    width: `${((resumo.porCanal[canal.id]?.recebidoCentavos ?? 0) / (resumo.vendidoPorCanalCentavos || 1)) * 100}%`,
                  }}
                />
              ))}
            </span>
            <span className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-tinta2">
              {deVenda.map((canal, indice) => {
                const dados = resumo.porCanal[canal.id]
                return (
                  <span key={canal.id} className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className={cn('size-2 rounded-[2px]', TONS_DE_LIMA[indice % TONS_DE_LIMA.length])}
                    />
                    {canal.nome} · {dados?.lancamentos ?? 0} ·{' '}
                    {Math.round(
                      ((dados?.recebidoCentavos ?? 0) / (resumo.vendidoPorCanalCentavos || 1)) * 100,
                    )}
                    %
                  </span>
                )
              })}
            </span>
          </div>
        ) : null}
      </Vidro>

      <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {canais.length === 0 ? (
          <Vazio
            icone={<IconeMegafone />}
            titulo="Nenhum canal"
            descricao="Ingresso online, bilheteria na porta, lista de promoter e Instagram costumam bastar para começar."
            acao={
              podeEditar ? (
                <Botao variante="secundario" onClick={() => setEditando('novo')}>
                  Novo canal
                </Botao>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela-leitura w-full [&_thead_th]:!border-t-0">
              <thead>
                <tr>
                  <th className="!pl-6">Canal</th>
                  <th className="w-34">Tipo</th>
                  <th className="w-44">Taxa</th>
                  <th className="w-28 text-right">Lançamentos</th>
                  <th className="w-36 text-right">Receita</th>
                  <th className="w-50">Participação</th>
                  <th className="w-12 !pr-3" />
                </tr>
              </thead>
              <tbody>
                {canais.map((canal, indice) => {
                  const dados = resumo.porCanal[canal.id]
                  const recebido = dados?.recebidoCentavos ?? 0
                  const fracao = recebido / (resumo.vendidoPorCanalCentavos || 1)
                  return (
                    <tr
                      key={canal.id}
                      draggable={podeEditar}
                      onDragStart={() => setArrastando(indice)}
                      onDragOver={(evento) => evento.preventDefault()}
                      onDrop={() => soltarEm(indice)}
                      className={cn(
                        arrastando === indice && 'opacity-40',
                        !canal.ativo && 'opacity-55',
                        podeEditar && 'cursor-grab active:cursor-grabbing',
                      )}
                    >
                      <td className="!pl-6">
                        <span className="flex items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-linha-forte bg-realce text-tinta2 [&>svg]:size-[18px]">
                            <IconeDoCanal canal={canal} />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-base font-semibold text-tinta-forte">
                              {canal.nome}
                            </span>
                            {canal.instagram || !canal.ativo ? (
                              <span className="block text-2xs text-tinta3">
                                {!canal.ativo ? 'Inativo' : `@${canal.instagram}`}
                              </span>
                            ) : null}
                          </span>
                        </span>
                      </td>
                      <td>
                        <Etiqueta tom={canal.tipo === 'venda' ? 'acento' : 'violeta'}>
                          {ROTULO_TIPO_CANAL[canal.tipo]}
                        </Etiqueta>
                      </td>
                      <td className="text-sm">
                        {canal.tipo === 'divulgacao' ? (
                          <span className="text-tinta3">—</span>
                        ) : canal.taxaBps > 0 ? (
                          <span className="text-critico">
                            {formatarPercentual(canal.taxaBps, canal.taxaBps % 100 === 0 ? 0 : 1)} por venda
                          </span>
                        ) : (
                          <span className="text-tinta">Sem taxa</span>
                        )}
                      </td>
                      <td className="num text-right text-sm font-semibold text-tinta-forte">
                        {canal.tipo === 'venda' ? (dados?.lancamentos ?? 0) : <span className="text-tinta3">—</span>}
                      </td>
                      <td className="text-right">
                        {recebido > 0 ? (
                          <Valor centavos={recebido} lucro className="text-md font-semibold" />
                        ) : (
                          <span className="text-tinta3">—</span>
                        )}
                      </td>
                      <td>
                        {canal.tipo === 'venda' ? (
                          <span className="flex items-center gap-3">
                            <Barra fracao={fracao} altura="sm" className="flex-1" />
                            <span className="num w-9 text-right text-xs text-tinta2">
                              {Math.round(fracao * 100)}%
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-tinta3">só divulga, não vende</span>
                        )}
                      </td>
                      <td className="!pr-3 text-right">
                        <Menu
                          titulo={canal.nome}
                          gatilho={
                            <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${canal.nome}`}>
                              <IconeReticencias />
                            </Botao>
                          }
                          itens={[
                            { rotulo: 'Editar canal', aoEscolher: () => setEditando(canal), desabilitado: !podeEditar },
                            {
                              rotulo: canal.ativo ? 'Desativar' : 'Reativar',
                              aoEscolher: () => alternarAtivo.mutate(canal),
                              desabilitado: !podeEditar,
                            },
                            {
                              rotulo: 'Excluir',
                              aoEscolher: () =>
                                canal.emUso > 0 ? excluir.mutate(canal.id) : excluirComDesfazer(canal.id),
                              perigo: true,
                              desabilitado: !podeEditar,
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-linha-sutil px-6 py-4 text-xs leading-relaxed text-tinta3">
          A taxa de cada canal é mostrada sobre o que ele vendeu no mês — ainda não é descontada do
          resultado do evento. Canais de divulgação não recebem pagantes e servem ao cronograma da
          campanha.
        </p>
      </section>

      {editando ? (
        <FormularioDeCanal
          canal={editando === 'novo' ? null : editando}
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

/** Tons de lima para a barra empilhada dos canais de venda. */
const TONS_DE_LIMA = ['bg-[#bcf23f]', 'bg-[#9fd424]', 'bg-[#7ba617]', 'bg-[#e4ff8f]', 'bg-[#5f8a0c]']

function Metrica({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5 @4xl:px-8 @4xl:first:pl-0 @4xl:last:pr-0">
      <dt className="rotulo">{rotulo}</dt>
      <dd className="flex flex-col gap-1.5">{children}</dd>
    </div>
  )
}

/** Ícone pelo nome: ingresso, porta, lista; divulgação é megafone. */
function IconeDoCanal({ canal }: { canal: CanalVisivel }) {
  const nome = canal.nome.toLocaleLowerCase('pt-BR')
  if (canal.tipo === 'divulgacao') return <IconeMegafone />
  if (nome.includes('porta') || nome.includes('bilheteria')) return <IconePorta />
  if (nome.includes('lista') || nome.includes('promoter')) return <IconeLista />
  return <IconeIngresso />
}

function FormularioDeCanal({
  canal,
  aoFechar,
  aoSalvar,
}: {
  canal: CanalVisivel | null
  aoFechar: () => void
  aoSalvar: () => void
}) {
  const avisos = useAvisos()
  const [nome, setNome] = useState(canal?.nome ?? '')
  const [tipo, setTipo] = useState<TipoCanal>(canal?.tipo ?? 'venda')
  const [taxa, setTaxa] = useState(canal ? String(canal.taxaBps / 100).replace('.', ',') : '0')
  const [instagram, setInstagram] = useState(canal?.instagram ?? '')
  const [telefone, setTelefone] = useState(canal?.telefone ?? '')
  const [erro, setErro] = useState<string | undefined>()

  const salvar = useMutation({
    mutationFn: () => {
      const dados = {
        nome: nome.trim(),
        tipo,
        taxa: tipo === 'venda' ? taxa.trim() || '0' : '0',
        instagram: instagram.trim() || null,
        telefone: telefone.trim() || null,
      }
      return canal
        ? atualizar<CanalVisivel>(`/api/canais/${canal.id}`, dados)
        : criar<CanalVisivel>('/api/canais', dados)
    },
    onSuccess: aoSalvar,
    onError: (falha) => avisos.falhou('Não consegui salvar o canal', mensagemDoErro(falha)),
  })

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo={canal ? 'Editar canal' : 'Novo canal'}
      descricao={canal?.nome ?? 'De onde vem o pagante, ou onde a festa é divulgada'}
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
                setErro('dê um nome ao canal')
                return
              }
              salvar.mutate()
            }}
          >
            Salvar canal
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-5">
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
              placeholder="Ex.: Ingresso online"
            />
          )}
        </Campo>

        <div className="flex flex-col gap-2">
          <span className="rotulo">Tipo</span>
          <div className="vidro-fino self-start rounded-[14px] p-1">
            <ControleSegmentado
              rotulo="Tipo de canal"
              tamanho="sm"
              valor={tipo}
              aoMudar={setTipo}
              opcoes={[
                { valor: 'venda', rotulo: ROTULO_TIPO_CANAL.venda },
                { valor: 'divulgacao', rotulo: ROTULO_TIPO_CANAL.divulgacao },
              ]}
            />
          </div>
        </div>

        {tipo === 'venda' ? (
          <Campo rotulo="Taxa ou comissão" ajuda="Sobre o valor de cada venda. Entra no total de taxas do mês, não no resultado do evento. Zero se o canal não cobra.">
            {(props) => (
              <EntradaValor
                {...props}
                sufixo="%"
                value={taxa}
                onChange={(evento) => setTaxa(evento.target.value)}
                className="sm:w-48"
              />
            )}
          </Campo>
        ) : null}

        <LinhaDeCampos>
          <Campo rotulo="Instagram">
            {(props) => (
              <Entrada
                {...props}
                value={instagram}
                onChange={(evento) => setInstagram(evento.target.value)}
                placeholder="@casa"
              />
            )}
          </Campo>
          <Campo rotulo="Telefone">
            {(props) => (
              <Entrada
                {...props}
                inputMode="tel"
                value={telefone}
                onChange={(evento) => setTelefone(evento.target.value)}
                placeholder="(11) 99999-0000"
              />
            )}
          </Campo>
        </LinhaDeCampos>
      </div>
    </Modal>
  )
}
