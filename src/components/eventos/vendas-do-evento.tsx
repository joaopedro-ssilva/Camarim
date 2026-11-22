'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Etiqueta, Valor } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { AreaDeTexto, Campo, Entrada, EntradaValor } from '@/components/ui/campo'
import { IconeFechar, IconeInfo, IconeIngresso, IconeLixeira, IconeSetaExterna } from '@/components/ui/icones'
import { Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { EtiquetaDeRecebimento } from '@/components/contas/prazo-de-recebimento'
import { hojeISO } from '@/lib/dates'
import { atualizar, buscar, criar, mensagemDoErro } from '@/lib/http'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { centavosDeTexto, formatarValor, somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CanalVisivel } from '@/modules/canais/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'

/**
 * Vendas externas do evento (design system, "Evento · Vendas externas").
 *
 * ## O que é
 *
 * Venda feita FORA da bilheteria: camarote por lista, combo no pix, mesa
 * vendida pelo promoter. O produtor registra o que foi vendido, quem comprou,
 * por qual canal, quanto — e anota o contexto (a lista do camarote, o
 * combinado).
 *
 * ## Por que isto NÃO é uma tabela nova
 *
 * Venda externa é receita. Numa tabela separada, teria de ser somada em seis
 * lugares (cartões do evento, comparativo, Início, CSV, ponto de equilíbrio e
 * mensal), e esquecer um esconde dinheiro. São colunas em `receita_evento`
 * (`comprador`, `observacoes`, `canal_id`) na categoria fixa "Vendas externas",
 * e o dinheiro entra em todas as contas sem uma linha de cálculo nova
 * (DESAFIOS.md 1.30).
 *
 * ## Rascunho antes de salvar
 *
 * A nova venda nasce como RASCUNHO local — nada vai ao servidor até "Salvar
 * venda", e só com valor maior que zero. A versão anterior criava uma linha
 * vazia no banco no clique e precisava de um estado paralelo para ela não
 * sumir do próprio filtro; com o rascunho, receita sem valor nunca existe.
 */
export function VendasDoEvento({
  eventoId,
  inicial,
  canais,
  podeEditar,
  timezone,
  aoVerReceitas,
}: {
  eventoId: string
  inicial: ReceitaVisivel[]
  /** Só os canais de VENDA ativos. */
  canais: CanalVisivel[]
  podeEditar: boolean
  timezone: string
  aoVerReceitas?: () => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.receitasDoEvento(eventoId)
  const hoje = hojeISO(timezone)

  /*
   * A MESMA chave de cache da grade de receitas: uma venda salva aqui aparece na
   * aba Receitas no mesmo quadro, sem recarregar.
   */
  const { data: todasAsReceitas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${eventoId}`),
    initialData: inicial,
  })
  // Exclusão ainda desfazível: a venda some aqui e na aba Receitas (exclusao-adiada.ts).
  const pendentes = usePendentesDeExclusao()
  const receitas = useMemo(
    () => (pendentes.size ? todasAsReceitas.filter((receita) => !pendentes.has(receita.id)) : todasAsReceitas),
    [todasAsReceitas, pendentes],
  )

  /**
   * A categoria fixa, garantida no servidor. POST porque escreve na primeira
   * chamada; é idempotente, então voltar à aba não duplica.
   */
  const { data: categoriaDeVendas } = useQuery({
    queryKey: ['categoria-vendas-externas'],
    queryFn: () => criar<CategoriaVisivel>('/api/categorias/vendas-externas', {}),
    staleTime: Infinity,
  })

  /*
   * O que conta como venda externa: estar na categoria de vendas, ou ter DONO
   * (comprador ou anotação). Consumo de bar não tem nem um nem outro, e não
   * aparece aqui mesmo que caia numa categoria parecida.
   */
  const vendas = useMemo(
    () =>
      receitas.filter(
        (receita) =>
          receita.categoriaId === categoriaDeVendas?.id ||
          receita.comprador !== null ||
          receita.observacoes !== null,
      ),
    [receitas, categoriaDeVendas],
  )

  const total = somarLista(
    vendas.map((venda) => venda.valorRealizadoCentavos ?? venda.valorPrevistoCentavos),
  )

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chave })
    clienteDeQuery.invalidateQueries({ queryKey: chaves.aReceber() })
  }

  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: Record<string, unknown> }) =>
      atualizar<ReceitaVisivel>(`/api/receitas/${id}`, mudanca),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('Não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useExclusaoComDesfazer<ReceitaVisivel>({
    chave,
    url: (id) => `/api/receitas/${id}`,
    descrever: (venda) => venda.comprador || venda.descricao || 'venda externa',
  })

  const nomeDoCanal = (id: string | null) => canais.find((canal) => canal.id === id)?.nome ?? null

  return (
    <div className="mt-5 flex flex-col gap-5">
      <div className="solido flex flex-wrap items-center gap-4 rounded-[var(--raio-grande)] px-5 py-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-acento-borda bg-acento-suave text-acento [&>svg]:size-[18px]">
          <IconeIngresso />
        </span>
        <p className="min-w-0 flex-1 basis-80 text-sm leading-relaxed text-tinta2">
          <span className="font-semibold text-tinta-forte">Venda feita fora da bilheteria.</span>{' '}
          Camarote por lista, combo no pix, mesa vendida pelo promoter. Cada venda salva entra
          sozinha em Receitas — não precisa lançar duas vezes.
        </p>
        {aoVerReceitas ? (
          <button
            type="button"
            onClick={aoVerReceitas}
            className="inline-flex items-center gap-1 text-xs font-semibold text-acento hover:underline"
          >
            Ver em Receitas <IconeSetaExterna className="size-3.5" />
          </button>
        ) : null}
      </div>

      {podeEditar ? (
        <NovaVenda
          eventoId={eventoId}
          categoriaId={categoriaDeVendas?.id ?? null}
          canais={canais}
          aoSalvar={invalidar}
        />
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="rotulo !text-tinta2">Vendas salvas</h3>
          <span className="text-xs text-tinta3">
            {plural(vendas.length, 'venda', 'vendas')} · <Valor centavos={total} />
          </span>
        </div>

        {vendas.length === 0 ? (
          <div className="flex items-center gap-4 rounded-[var(--raio-grande)] border border-dashed border-linha-forte px-6 py-6">
            <span className="grid size-12 shrink-0 place-items-center rounded-[13px] border border-linha-forte bg-realce text-tinta3 [&>svg]:size-5">
              <IconeIngresso />
            </span>
            <span>
              <span className="block text-sm font-semibold text-tinta-forte">
                Nenhuma venda salva neste evento
              </span>
              <span className="block text-xs text-tinta3">
                Quando salvar a venda acima, ela aparece aqui e em Receitas, dentro de Vendas
                externas.
              </span>
            </span>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {vendas.map((venda) => (
              <CartaoDeVenda
                key={venda.id}
                venda={venda}
                canal={nomeDoCanal(venda.canalId)}
                canais={canais}
                hoje={hoje}
                podeEditar={podeEditar}
                aoEditar={(mudanca) => editar.mutate({ id: venda.id, mudanca })}
                aoExcluir={() => excluir(venda.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/**
 * O formulário de nova venda, em rascunho local. Só vai ao servidor em
 * "Salvar venda", e só com valor maior que zero.
 */
function NovaVenda({
  eventoId,
  categoriaId,
  canais,
  aoSalvar,
}: {
  eventoId: string
  categoriaId: string | null
  canais: CanalVisivel[]
  aoSalvar: () => void
}) {
  const avisos = useAvisos()
  const [descricao, setDescricao] = useState('')
  const [comprador, setComprador] = useState('')
  const [canalId, setCanalId] = useState<string | null>(null)
  const [valor, setValor] = useState('')
  const [observacoes, setObservacoes] = useState('')
  const [recebeEm, setRecebeEm] = useState('')
  const [erro, setErro] = useState<{ descricao?: string; valor?: string }>({})

  const centavos = centavosDeTexto(valor)
  const temRascunho = [descricao, comprador, valor, observacoes].some((campo) => campo.trim() !== '')

  function descartar() {
    setDescricao('')
    setComprador('')
    setCanalId(null)
    setValor('')
    setObservacoes('')
    setRecebeEm('')
    setErro({})
  }

  const salvar = useMutation({
    mutationFn: () =>
      criar<ReceitaVisivel>('/api/receitas', {
        eventoId,
        categoriaId,
        descricao: descricao.trim(),
        comprador: comprador.trim() || null,
        observacoes: observacoes.trim() || null,
        canalId,
        // A venda aconteceu: previsto e valor da festa são o mesmo número. Se o
        // dinheiro só vem depois, a data põe a linha na fila A receber.
        valorPrevistoCentavos: centavos ?? 0,
        valorRealizadoCentavos: centavos ?? 0,
        recebeEm: recebeEm || null,
      }),
    onSuccess: () => {
      descartar()
      aoSalvar()
    },
    onError: (falha) => avisos.falhou('Não consegui salvar a venda', mensagemDoErro(falha)),
  })

  function tentarSalvar() {
    const erros: typeof erro = {}
    if (!descricao.trim()) erros.descricao = 'diga o que foi vendido'
    if (centavos === null || centavos <= 0) erros.valor = 'o valor precisa ser maior que zero'
    setErro(erros)
    if (Object.keys(erros).length === 0 && categoriaId) salvar.mutate()
  }

  return (
    <section className="solido rounded-[var(--raio-grande)]">
      <header className="flex items-center justify-between gap-3 px-6 pb-2 pt-5">
        <span className="flex items-center gap-2.5">
          <h3 className="text-lg font-semibold text-tinta-forte">Nova venda</h3>
          {temRascunho ? (
            <Etiqueta tom="neutro" comPonto>
              Rascunho
            </Etiqueta>
          ) : null}
        </span>
        {temRascunho ? (
          <Botao variante="fantasma" tamanho="icone-sm" aria-label="Descartar rascunho" onClick={descartar}>
            <IconeFechar className="size-4" />
          </Botao>
        ) : null}
      </header>

      <div className="grid gap-x-4 gap-y-5 px-6 pb-5 pt-3 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(0,0.65fr)]">
        <Campo rotulo="O que foi vendido" erro={erro.descricao}>
          {(props) => (
            <Entrada
              {...props}
              value={descricao}
              onChange={(evento) => setDescricao(evento.target.value)}
              placeholder="Ex.: camarote para 4 com combo"
            />
          )}
        </Campo>
        <Campo rotulo="Quem comprou">
          {(props) => (
            <Entrada
              {...props}
              value={comprador}
              onChange={(evento) => setComprador(evento.target.value)}
              placeholder="Ana Prado"
            />
          )}
        </Campo>
        <Campo rotulo="Canal">
          {(props) => (
            <Selecao
              {...props}
              valor={canalId}
              aoMudar={setCanalId}
              placeholder={canais.length === 0 ? 'Sem canal de venda' : 'Escolher'}
              desabilitado={canais.length === 0}
              opcoes={canais.map((canal) => ({ valor: canal.id, rotulo: canal.nome }))}
            />
          )}
        </Campo>
        <Campo rotulo="Valor" erro={erro.valor}>
          {(props) => (
            <EntradaValor
              {...props}
              prefixo="R$"
              value={valor}
              placeholder="0,00"
              onChange={(evento) => setValor(evento.target.value)}
            />
          )}
        </Campo>
        <Campo rotulo="Cai em" detalhe="só se vier depois">
          {(props) => (
            <Entrada
              {...props}
              type="date"
              value={recebeEm}
              onChange={(evento) => setRecebeEm(evento.target.value)}
            />
          )}
        </Campo>
        <Campo
          rotulo="Observação"
          detalhe="lista de nomes, combinado, o que precisar lembrar"
          className="@3xl:col-span-3"
        >
          {(props) => (
            <AreaDeTexto
              {...props}
              rows={3}
              value={observacoes}
              onChange={(evento) => setObservacoes(evento.target.value)}
              placeholder="Lista do camarote: Ana, Léo, +2. Levou combo junto, adiantado no pix."
            />
          )}
        </Campo>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-6 py-4">
        <span className="flex items-center gap-2 text-xs text-tinta3">
          <IconeInfo className="size-4 shrink-0" />
          Só entra na receita depois de salva, e com valor maior que zero.
        </span>
        <span className="flex items-center gap-2">
          <Botao variante="fantasma" disabled={!temRascunho} onClick={descartar}>
            Descartar
          </Botao>
          <Botao
            variante="primario"
            disabled={!categoriaId}
            carregando={salvar.isPending}
            onClick={tentarSalvar}
          >
            Salvar venda
          </Botao>
        </span>
      </footer>
    </section>
  )
}

/**
 * Uma venda salva. Os campos gravam ao SAIR do campo, nunca a cada tecla —
 * digitar uma lista de dez nomes dispararia dezenas de PATCH.
 */
function CartaoDeVenda({
  venda,
  canal,
  canais,
  hoje,
  podeEditar,
  aoEditar,
  aoExcluir,
}: {
  venda: ReceitaVisivel
  canal: string | null
  canais: CanalVisivel[]
  hoje: string
  podeEditar: boolean
  aoEditar: (mudanca: Record<string, unknown>) => void
  aoExcluir: () => void
}) {
  const valor = venda.valorRealizadoCentavos ?? venda.valorPrevistoCentavos
  const classeCampo =
    'w-full rounded-[8px] border border-transparent bg-transparent px-2 py-1.5 text-sm outline-none hover:border-linha-forte focus:border-[rgba(188,242,63,0.5)] focus:bg-afundado disabled:opacity-70'

  return (
    <li className="solido group flex gap-3 rounded-[var(--raio-medio)] px-4 py-3.5">
      <div className="grid min-w-0 flex-1 gap-x-3 gap-y-1 @3xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.8fr)_8rem]">
        <input
          key={`d-${venda.id}-${venda.descricao}`}
          defaultValue={venda.descricao}
          disabled={!podeEditar}
          aria-label="O que foi vendido"
          onBlur={(evento) => {
            const novo = evento.target.value.trim()
            if (novo && novo !== venda.descricao) aoEditar({ descricao: novo })
          }}
          className={cn(classeCampo, 'font-semibold text-tinta-forte')}
        />
        <input
          key={`c-${venda.id}-${venda.comprador ?? ''}`}
          defaultValue={venda.comprador ?? ''}
          disabled={!podeEditar}
          aria-label="Quem comprou"
          placeholder="quem comprou"
          onBlur={(evento) => {
            const novo = evento.target.value.trim()
            if (novo !== (venda.comprador ?? '')) aoEditar({ comprador: novo || null })
          }}
          className={cn(classeCampo, 'text-tinta2 placeholder:text-tinta4')}
        />
        <select
          value={venda.canalId ?? ''}
          disabled={!podeEditar}
          aria-label="Canal da venda"
          onChange={(evento) => aoEditar({ canalId: evento.target.value || null })}
          className={cn(classeCampo, 'appearance-none text-tinta2 [&>option]:bg-realce')}
        >
          <option value="">{canal ?? 'sem canal'}</option>
          {canais.map((opcao) => (
            <option key={opcao.id} value={opcao.id}>
              {opcao.nome}
            </option>
          ))}
        </select>
        <input
          key={`v-${venda.id}-${valor}`}
          defaultValue={valor === 0 ? '' : formatarValor(valor)}
          disabled={!podeEditar}
          inputMode="decimal"
          aria-label="Valor"
          placeholder="0,00"
          onBlur={(evento) => {
            const centavos = centavosDeTexto(evento.target.value)
            if (centavos !== null && centavos !== valor) {
              aoEditar({ valorPrevistoCentavos: centavos, valorRealizadoCentavos: centavos })
            }
          }}
          className={cn(classeCampo, 'num text-right font-semibold text-apurado')}
        />
        <textarea
          key={`o-${venda.id}-${venda.observacoes ?? ''}`}
          defaultValue={venda.observacoes ?? ''}
          disabled={!podeEditar}
          rows={1}
          aria-label="Observação"
          placeholder="observação"
          onBlur={(evento) => {
            const novo = evento.target.value.trim()
            if (novo !== (venda.observacoes ?? '')) aoEditar({ observacoes: novo || null })
          }}
          className={cn(classeCampo, 'resize-y text-xs text-tinta3 placeholder:text-tinta4 @3xl:col-span-4')}
        />
        <span className="px-2 pt-1 @3xl:col-span-4">
          <EtiquetaDeRecebimento
            receita={venda}
            hoje={hoje}
            podeEditar={podeEditar}
            descricao={venda.descricao}
            aoMudar={(mudanca) => aoEditar({ ...mudanca })}
          />
        </span>
      </div>
      {podeEditar ? (
        <button
          type="button"
          onClick={aoExcluir}
          aria-label={`Excluir a venda ${venda.descricao}`}
          className="grid size-8 shrink-0 place-items-center self-start rounded-[8px] text-tinta3 opacity-0 hover:bg-critico-suave hover:text-critico group-hover:opacity-100 focus:opacity-100"
        >
          <IconeLixeira className="size-4" />
        </button>
      ) : null}
    </li>
  )
}
