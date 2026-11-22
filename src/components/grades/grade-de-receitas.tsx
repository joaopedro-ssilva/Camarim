'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { FormularioDeCategoria } from '@/components/cadastros/formulario-de-categoria'
import { Barra, Contador, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { useAvisos } from '@/components/ui/avisos'
import { EtiquetaDeRecebimento } from '@/components/contas/prazo-de-recebimento'
import { hojeISO } from '@/lib/dates'
import { atualizar, buscar, criar, mensagemDoErro, substituir } from '@/lib/http'
import { formatarPercentual, somarLista } from '@/lib/money'
import {
  aguardandoRecebimento,
  totalAReceberDaFesta,
} from '@/modules/receitas/domain/recebimento'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import { ROTULO_CENARIO_RECEITA, type EntradaAtualizarReceita } from '@/modules/receitas/schema'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import { AdicionarPorCategoria } from './adicionar-por-categoria'
import { CampoDoCartao, SetasDeOrdem } from './cartao'
import { useEhCompacto } from './usar-largura'
import { CelulaSelecao, CelulaTexto, CelulaValor } from './celula'
import { useGrupos, useRecolhidas } from './agrupar'
import {
  IconeChevron,
  IconeConfere,
  IconeIngresso,
  IconeLixeira,
  IconeMais,
  IconeSetaExterna,
} from '@/components/ui/icones'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { NOME_CATEGORIA_VENDA_EXTERNA } from '@/modules/categorias/schema'
import { MoverParaCategoria } from './mover-para-categoria'
import { MenuDaLinhaNoToque } from './menu-da-linha-no-toque'
import { BotaoDeDensidade, useDensidadeDaGrade } from './densidade'
import { usePreferencia } from '@/components/providers/preferencias'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from './exclusao-adiada'
import { PontoDeCategoria } from '@/components/ui/identidade'

/**
 * Grade de receitas. Mesma mecânica da grade de custos, com duas colunas a
 * menos.
 *
 * A marca de bilheteria SAIU daqui. Ela continua existindo e continua mudando
 * cálculo (ticket médio e ponto de equilíbrio), mas passou a ser propriedade da
 * CATEGORIA — marcada uma vez em Cadastros, não em cada lançamento. A pergunta
 * do dono do produto foi exatamente essa: por que ele tinha que dizer de novo,
 * em toda linha, que ingresso é ingresso.
 *
 * Quem é bilheteria aparece nesta tela como legenda ao lado do nome da
 * categoria, para o cálculo não ficar invisível — só não é mais editável aqui.
 */
export function GradeDeReceitas({
  eventoId,
  inicial,
  categorias,
  podeEditar,
  timezone,
  aoIrParaVendas,
  comVendasExternas,
}: {
  eventoId: string
  inicial: ReceitaVisivel[]
  categorias: CategoriaVisivel[]
  podeEditar: boolean
  /** Fuso da organização: é ele que diz se um recebimento está atrasado. */
  timezone: string
  /** Leva à aba de vendas externas, pela linha fixa de vendas. */
  aoIrParaVendas?: () => void
  /**
   * Se a aba Vendas externas existe nesta organização.
   *
   * Importa porque `comprador` e `observacoes` SÓ se digitam lá. Desligar a aba
   * sem mais nada esconderia dado já gravado — o nome de quem comprou o
   * camarote —, e esconder dado é exatamente o que os ajustes prometem não
   * fazer. Com a aba desligada, o comprador aparece aqui, ao lado da descrição,
   * em leitura.
   */
  comVendasExternas: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const ehCompacto = useEhCompacto()
  const chave = chaves.receitasDoEvento(eventoId)
  const hoje = hojeISO(timezone)
  const [arrastando, setArrastando] = useState<number | null>(null)

  const { data: todasAsReceitas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${eventoId}`),
    initialData: inicial,
  })
  const pendentes = usePendentesDeExclusao()
  const receitas = useMemo(
    () => (pendentes.size ? todasAsReceitas.filter((receita) => !pendentes.has(receita.id)) : todasAsReceitas),
    [todasAsReceitas, pendentes],
  )

  /**
   * Repetir o previsto: preenche de uma vez o que ainda não foi apurado.
   *
   * O dono do produto reclamou de ter que digitar o realizado à mão linha por
   * linha, e ele está certo — na maior parte das linhas o valor apurado é
   * exatamente o previsto. Cachê combinado é pago pelo combinado; locação é a
   * do contrato. O que de fato varia é bar, bebida e bilheteria.
   *
   * Duas decisões que tornam isto seguro em vez de perigoso:
   *
   * 1. **Só preenche o que está VAZIO.** Nunca sobrescreve valor digitado. Um
   *    botão que apaga trabalho manual é um botão que ninguém clica duas vezes.
   * 2. **Diz quantas linhas vai mexer**, no próprio rótulo, e desaparece quando
   *    não há nenhuma. Ação em lote sem contagem é aposta.
   *
   * Manda um PATCH por linha, e não um endpoint em lote, de propósito: a
   * arquitetura é de mutação granular (seção 7) e é ela que dá a atualização
   * otimista linha a linha. Com no máximo algumas dezenas de linhas por evento,
   * o custo é irrelevante; se um dia virar centena, aí vale o endpoint.
   */
  // Agrupado é o padrão, igual à grade de custos: numa festa a pergunta é
  // "quanto veio de bar?", não "qual foi a sétima linha".
  // Pastas ou Lista, lembrado entre visitas (lib/preferencias.ts).
  const [modoDaGrade, setModoDaGrade] = usePreferencia('receitas.modo', 'pastas', ['pastas', 'lista'])
  const agrupado = modoDaGrade === 'pastas'
  const [densidade, alternarDensidade] = useDensidadeDaGrade()
  const grupos = useGrupos(receitas)
  const pastas = useRecolhidas()

  /**
   * O que a tabela percorre: cabeçalho de grupo e linha de receita na MESMA
   * lista.
   *
   * Podia ser um `<tbody>` por grupo, como na grade de custos, mas isso
   * obrigaria a renderizar o JSX da linha em dois lugares (agrupado e lista) ou
   * a extrair um componente com dez props de closure. Achatando, o JSX da linha
   * continua existindo UMA vez e o cabeçalho é só outro tipo de item.
   *
   * Grupo fechado devolve só o cabeçalho: as linhas nem entram na árvore, então
   * fechar pasta realmente alivia a tela em vez de só esconder com CSS.
   */
  const linhas = useMemo(() => {
    if (!agrupado) {
      return receitas.map((receita, indice) => ({ tipo: 'receita' as const, receita, indice }))
    }
    return grupos.flatMap((grupo) => {
      const cabecalho = {
        tipo: 'grupo' as const,
        grupo,
        previsto: somarLista(grupo.itens.map(({ item }) => item.valorPrevistoCentavos)),
        recebido: somarLista(grupo.itens.map(({ item }) => item.valorRealizadoCentavos ?? 0)),
      }
      if (pastas.estaRecolhida(grupo.categoriaId)) return [cabecalho]
      return [
        cabecalho,
        ...grupo.itens.map(({ item, indice }) => ({
          tipo: 'receita' as const,
          receita: item,
          indice,
        })),
      ]
    })
  }, [agrupado, grupos, receitas, pastas])

  const semRecebido = receitas.filter((receita) => receita.valorRealizadoCentavos === null)

  function repetirPrevisto() {
    for (const receita of semRecebido) {
      editar.mutate({
        id: receita.id,
        mudanca: { valorRealizadoCentavos: receita.valorPrevistoCentavos },
      })
    }
  }

  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: EntradaAtualizarReceita }) =>
      atualizar<ReceitaVisivel>(`/api/receitas/${id}`, mudanca),
    onMutate: async ({ id, mudanca }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chave })
      const anterior = clienteDeQuery.getQueryData<ReceitaVisivel[]>(chave)
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) =>
          linha.id === id
            ? {
                ...linha,
                ...(mudanca.categoriaId !== undefined && { categoriaId: mudanca.categoriaId }),
                ...(mudanca.descricao !== undefined && { descricao: mudanca.descricao }),
                ...(mudanca.valorPrevistoCentavos !== undefined && {
                  valorPrevistoCentavos: mudanca.valorPrevistoCentavos,
                }),
                ...(mudanca.valorRealizadoCentavos !== undefined && {
                  valorRealizadoCentavos: mudanca.valorRealizadoCentavos ?? null,
                }),
                ...(mudanca.recebeEm !== undefined && { recebeEm: mudanca.recebeEm }),
                // Tirar o prazo tira o "caiu", como no service.
                ...(mudanca.recebeEm === null && { recebidoEm: null }),
                ...(mudanca.recebidoEm !== undefined && { recebidoEm: mudanca.recebidoEm }),
                ...(mudanca.caiuHoje && { recebidoEm: hoje }),
              }
            : linha,
        ),
      )
      return { anterior }
    },
    onError: (erro, _variaveis, contexto) => {
      if (contexto?.anterior) clienteDeQuery.setQueryData(chave, contexto.anterior)
      avisos.falhou('não consegui salvar essa linha', mensagemDoErro(erro))
    },
    onSuccess: (salva) => {
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) =>
        (atual ?? []).map((linha) => (linha.id === salva.id ? salva : linha)),
      )
      clienteDeQuery.invalidateQueries({ queryKey: chaves.aReceber() })
    },
  })

  /*
   * Categorias cadastradas DAQUI, pelo "Nova categoria…" do botão de adicionar.
   * A lista da grade chega do servidor como prop; a nova entra nesta lista
   * local para o seletor da linha já conhecê-la.
   */
  const [categoriasNovas, setCategoriasNovas] = useState<CategoriaVisivel[]>([])
  const [criandoCategoria, setCriandoCategoria] = useState(false)
  const todasAsCategorias = useMemo(
    () => [...categorias, ...categoriasNovas.filter((nova) => !categorias.some((c) => c.id === nova.id))],
    [categorias, categoriasNovas],
  )

  /**
   * A linha nasce NA categoria escolhida. Antes nascia sempre na primeira da
   * lista, e com a grade em pastas a receita de bar caía na pasta da
   * bilheteria. Ver adicionar-por-categoria.tsx.
   */
  const adicionar = useMutation({
    mutationFn: (categoriaId: string) =>
      criar<ReceitaVisivel>('/api/receitas', {
        eventoId,
        categoriaId,
        descricao: 'nova receita',
        valorPrevistoCentavos: 0,
      }),
    onSuccess: (nova) => {
      clienteDeQuery.setQueryData<ReceitaVisivel[]>(chave, (atual) => [...(atual ?? []), nova])
      requestAnimationFrame(() => {
        const alvo = document.querySelector<HTMLElement>(
          `[data-linha="${receitas.length}"][data-coluna="descricao-receita"]`,
        )
        alvo?.focus()
        if (alvo instanceof HTMLInputElement) alvo.select()
      })
    },
    onError: (erro) => avisos.falhou('não consegui adicionar', mensagemDoErro(erro)),
  })

  /** Some na hora; vai ao servidor seis segundos depois, se ninguém desfizer. */
  const excluir = useExclusaoComDesfazer<ReceitaVisivel>({
    chave,
    url: (id) => `/api/receitas/${id}`,
    descrever: (receita) => receita.descricao || 'receita sem descrição',
  })

  const reordenar = useMutation({
    mutationFn: (ids: string[]) => substituir('/api/receitas/ordem', { eventoId, ids }),
    onError: (erro) => {
      clienteDeQuery.invalidateQueries({ queryKey: chave })
      avisos.falhou('não consegui reordenar', mensagemDoErro(erro))
    },
  })

  const totais = useMemo(
    () => ({
      previsto: somarLista(receitas.map((receita) => receita.valorPrevistoCentavos)),
      realizado: somarLista(receitas.map((receita) => receita.valorRealizadoCentavos ?? 0)),
      bilheteria: somarLista(
        receitas
          .filter((receita) => receita.ehBilheteria)
          .map((receita) => receita.valorRealizadoCentavos ?? 0),
      ),
    }),
    [receitas],
  )

  const opcoesDeCategoria = useMemo(
    () => todasAsCategorias.map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome })),
    [todasAsCategorias],
  )

  function aplicarOrdem(reordenados: ReceitaVisivel[]) {
    clienteDeQuery.setQueryData(chave, reordenados)
    reordenar.mutate(reordenados.map((linha) => linha.id))
  }

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...receitas]
    const [movida] = reordenados.splice(arrastando, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    aplicarOrdem(reordenados)
    setArrastando(null)
  }

  /** Reordenar por setas: funciona em toque, ao contrário do arrastar. */
  function mover(indice: number, direcao: -1 | 1) {
    const destino = indice + direcao
    if (destino < 0 || destino >= receitas.length) return
    const reordenados = [...receitas]
    const [movida] = reordenados.splice(indice, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    aplicarOrdem(reordenados)
  }

  const aReceber = totalAReceberDaFesta(receitas)
  const temGrupoDeVendas = grupos.some((grupo) => grupo.nome === NOME_CATEGORIA_VENDA_EXTERNA)

  function adicionarReceita(categoriaId: string) {
    // Pasta recolhida abre: senão a linha nova nasceria invisível.
    if (pastas.estaRecolhida(categoriaId)) pastas.alternar(categoriaId)
    adicionar.mutate(categoriaId)
  }

  const botaoDeAdicionar = (
    extra: Partial<Pick<Parameters<typeof AdicionarPorCategoria>[0], 'variante' | 'tamanho' | 'className'>>,
  ) => (
    <AdicionarPorCategoria
      rotulo="Adicionar receita"
      categorias={todasAsCategorias}
      aoEscolher={adicionarReceita}
      aoCriarCategoria={() => setCriandoCategoria(true)}
      {...extra}
    />
  )

  const modais = criandoCategoria ? (
    <FormularioDeCategoria
      natureza="receita"
      aoFechar={() => setCriandoCategoria(false)}
      aoCriar={(categoria) => {
        setCategoriasNovas((atuais) => [...atuais, categoria])
        adicionarReceita(categoria.id)
      }}
    />
  ) : null

  if (receitas.length === 0) {
    return (
      <section className="solido mt-5 rounded-[var(--raio-grande)]">
        {modais}
        <Vazio
          icone={<IconeIngresso />}
          titulo="Nenhuma receita lançada"
          descricao="Comece pela bilheteria prevista. Bar, camarote e patrocínio entram como linhas separadas."
          acao={
            podeEditar ? botaoDeAdicionar({ variante: 'secundario', tamanho: 'md' }) : null
          }
        />
      </section>
    )
  }

  return (
    <section className="solido mt-5 rounded-[var(--raio-grande)]">
      {/* A barra da grade: modo de leitura à esquerda, totais e ações à direita. */}
      {!ehCompacto ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-linha px-4 py-3.5">
          <div className="vidro-fino rounded-[14px] p-1">
            <ControleSegmentado
              rotulo="Modo da grade"
              tamanho="sm"
              valor={agrupado ? 'categoria' : 'lista'}
              aoMudar={(valor) => setModoDaGrade(valor === 'categoria' ? 'pastas' : 'lista')}
              opcoes={[
                { valor: 'categoria', rotulo: 'Por categoria' },
                { valor: 'lista', rotulo: 'Lista' },
              ]}
            />
          </div>
          <BotaoDeDensidade densidade={densidade} alternar={alternarDensidade} />

          <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
            <dl className="flex items-end gap-5">
              <Total rotulo={ROTULO_CENARIO_RECEITA.orcado}>
                <Valor centavos={totais.previsto} className="text-sm font-semibold text-tinta-forte" />
              </Total>
              <Total rotulo={ROTULO_CENARIO_RECEITA.realizado}>
                <Valor centavos={totais.realizado} className="text-sm font-semibold text-tinta2" />
              </Total>
              <Total rotulo="A receber">
                <Valor centavos={aReceber} className="text-sm font-semibold text-previsto" />
              </Total>
            </dl>
            <span aria-hidden className="hidden h-8 w-px bg-linha lg:block" />
            {podeEditar && semRecebido.length > 0 ? (
              <Botao variante="fantasma" tamanho="sm" onClick={repetirPrevisto}>
                Marcar {semRecebido.length === 1 ? 'a receita como recebida' : 'todas recebidas'}
              </Botao>
            ) : null}
            {podeEditar ? botaoDeAdicionar({}) : null}
          </div>
        </div>
      ) : null}

      {/* Celular: cartões. Mesmo dado, mesmas células, mesma edição otimista. */}
      {ehCompacto ? (
        <>
          <ul className="flex flex-col gap-2 p-2">
            {receitas.map((receita, indice) => (
              <CartaoDeReceita
                key={receita.id}
                receita={receita}
                indice={indice}
                total={receitas.length}
                hoje={hoje}
                podeEditar={podeEditar}
                opcoesDeCategoria={opcoesDeCategoria}
                aoEditar={(mudanca) => editar.mutate({ id: receita.id, mudanca })}
                aoExcluir={() => excluir(receita.id)}
                aoMover={(direcao) => mover(indice, direcao)}
              />
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-linha px-4 py-3 text-sm">
            <span className="font-medium text-tinta2">
              Total · {plural(receitas.length, 'linha', 'linhas')}
            </span>
            <Valor centavos={totais.previsto} destacado />
          </div>
          {podeEditar ? (
            <div className="border-t border-linha px-3 py-3">
              {botaoDeAdicionar({ className: 'w-full' })}
            </div>
          ) : null}
        </>
      ) : (
        <div className="rolagem-lateral overflow-x-auto">
          {/*
            58rem = soma das larguras declaradas (50,25rem agrupado, 48,25rem
            em Lista) mais a coluna de acoes. Eram 68rem, dimensionadas para
            quando "Parte da receita" existia nos dois modos e "Previsto" tinha
            8rem; manter o numero antigo faria a grade rolar de lado sem ter
            coluna para mostrar.
          */}
          {/*
            Soma das larguras declaradas + a coluna de ações (Receber ~5,25rem,
            mover e lixeira 1,75 cada, vãos). O 58rem fixo esquecia as ações, e em
            1280 px "Receber" encostava em "A receber" (CLAUDE.md seção 8).
          */}
          <table
            data-densidade={densidade}
            className="grade-densa w-full"
            style={{ minWidth: `${2.25 + 16 + (agrupado ? 11 : 9) + 6 + 7 + 8 + (agrupado ? 10 : 8)}rem` }}
          >
            <thead>
              <tr>
                <th className="fixa-alca w-9" />
                <th className="fixa-descricao w-[16rem] !pl-2.5">{agrupado ? 'Categoria · descrição' : 'Descrição'}</th>
                {agrupado ? null : <th className="w-36">Categoria</th>}
                {/*
                  "Parte da receita" e coluna do CABECALHO DE GRUPO: ali ela
                  mostra a barra e o percentual que a categoria representa da
                  receita prevista. No modo Lista nao existe grupo, e a coluna
                  ficava 11rem vazia em TODA linha — o olho atravessava vao
                  branco entre a categoria e o valor. Por isso ela so existe
                  agrupada, espelhando a coluna Categoria, que faz o inverso.
                */}
                {agrupado ? <th className="w-44">Parte da receita</th> : null}
                <th className="w-24 text-right">{ROTULO_CENARIO_RECEITA.orcado}</th>
                <th className="w-28 text-right">{ROTULO_CENARIO_RECEITA.realizado}</th>
                <th className="w-32">Situação</th>
                {/* Sem largura: absorve a sobra, para os dados ficarem juntos à esquerda. */}
                <th />
              </tr>
            </thead>
            <tbody>
              {linhas.map((linha) => {
                if (linha.tipo === 'grupo') {
                  const grupo = linha.grupo
                  const recolhida = pastas.estaRecolhida(grupo.categoriaId)
                  const parte = totais.previsto > 0 ? linha.previsto / totais.previsto : 0
                  const tudoRecebido = grupo.itens.every(({ item }) => item.valorRealizadoCentavos !== null)
                  return (
                    <tr key={`grupo-${grupo.categoriaId}`} className="linha-de-grupo bg-white/[0.025] hover:!bg-white/[0.04]">
                      <td className="fixa-alca text-center">
                        <button
                          type="button"
                          onClick={() => pastas.alternar(grupo.categoriaId)}
                          aria-expanded={!recolhida}
                          aria-label={`${recolhida ? 'Abrir' : 'Fechar'} ${grupo.nome}`}
                          className="grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-tinta"
                        >
                          <IconeChevron
                            className={cn(
                              'size-4 transition-transform duration-[var(--dur-1)]',
                              recolhida ? 'rotate-0' : 'rotate-90',
                            )}
                          />
                        </button>
                      </td>
                      <td className="fixa-descricao py-3 !pl-2.5">
                        <button
                          type="button"
                          onClick={() => pastas.alternar(grupo.categoriaId)}
                          className="flex items-center gap-2.5 text-left"
                        >
                          <PontoDeCategoria nome={grupo.nome} cor={grupo.cor} />
                          <span className="text-base font-semibold text-tinta-forte">{grupo.nome}</span>
                          <Contador valor={grupo.itens.length} />
                        </button>
                      </td>
                      <td className="px-2.5">
                        <span className="flex items-center gap-3">
                          <Barra fracao={parte} altura="sm" className="flex-1" />
                          <span className="num w-12 text-right text-xs text-tinta2">
                            {formatarPercentual(Math.round(parte * 10_000), 1)}
                          </span>
                        </span>
                      </td>
                      <td className="px-2.5 text-right">
                        <Valor centavos={linha.previsto} semSimbolo className="text-sm font-semibold text-tinta-forte" />
                      </td>
                      <td className="px-2.5 text-right">
                        <Valor centavos={linha.recebido} semSimbolo className="text-sm text-tinta2" />
                      </td>
                      <td className="px-2.5 text-xs font-medium">
                        {tudoRecebido ? (
                          <span className="text-acento">Recebido</span>
                        ) : (
                          <span className="text-previsto">A receber</span>
                        )}
                      </td>
                      <td className="pr-2 text-right">
                        {/* Dentro da pasta, a categoria já está dita: o "+" daqui não pergunta. */}
                        {podeEditar ? (
                          <button
                            type="button"
                            onClick={() => adicionarReceita(grupo.categoriaId)}
                            aria-label={`Adicionar receita em ${grupo.nome}`}
                            title={`Adicionar receita em ${grupo.nome}`}
                            className="alvo-de-toque inline-grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-acento focus-visible:outline-2 focus-visible:outline-foco"
                          >
                            <IconeMais className="size-4" />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  )
                }

                const receita = linha.receita
                const indice = linha.indice
                // Nome da linha para o leitor de tela; posição quando ainda não há
                // descrição, porque "linha 3" referencia melhor que vazio.
                const daLinha = receita.descricao.trim() || `linha ${indice + 1}`
                const recebida = receita.valorRealizadoCentavos !== null
                return (
                  <tr
                    key={receita.id}
                    draggable={podeEditar && !agrupado}
                    onDragStart={() => setArrastando(indice)}
                    onDragOver={(evento) => evento.preventDefault()}
                    onDrop={() => soltarEm(indice)}
                    className={cn('group', arrastando === indice && 'opacity-40')}
                  >
                    <td className="fixa-alca text-center">
                      {agrupado ? null : (
                        <span
                          aria-hidden
                          className={cn(
                            'select-none text-tinta3',
                            podeEditar ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
                          )}
                        >
                          ⠿
                        </span>
                      )}
                    </td>
                    <td className={cn('fixa-descricao', agrupado && 'pl-4')}>
                      <CelulaTexto
                        linha={indice}
                        coluna="descricao-receita"
                        rotulo={`Descrição de ${daLinha}`}
                        desabilitada={!podeEditar}
                        valor={receita.descricao}
                        placeholder="Descreva a receita"
                        aoGravar={(valor) =>
                          valor && editar.mutate({ id: receita.id, mudanca: { descricao: valor } })
                        }
                        className="font-medium text-tinta-forte"
                      />
                      {!comVendasExternas && receita.comprador ? (
                        <span
                          className="block truncate px-2.5 pb-1.5 text-2xs text-tinta3"
                          title={receita.observacoes ?? undefined}
                        >
                          {receita.comprador}
                        </span>
                      ) : null}
                    </td>
                    {agrupado ? null : (
                      <td>
                        <CelulaSelecao
                          linha={indice}
                          coluna="categoria-receita"
                          rotulo={`Categoria de ${daLinha}`}
                          desabilitada={!podeEditar}
                          valor={receita.categoriaId}
                          opcoes={opcoesDeCategoria}
                          aoGravar={(valor) =>
                            valor && editar.mutate({ id: receita.id, mudanca: { categoriaId: valor } })
                          }
                        />
                      </td>
                    )}
                    {agrupado ? <td /> : null}
                    <td>
                      <CelulaValor
                        linha={indice}
                        coluna="previsto"
                        rotulo={`${ROTULO_CENARIO_RECEITA.orcado} de ${daLinha}`}
                        desabilitada={!podeEditar}
                        centavos={receita.valorPrevistoCentavos}
                        aoGravar={(valor) =>
                          editar.mutate({ id: receita.id, mudanca: { valorPrevistoCentavos: valor ?? 0 } })
                        }
                        className="font-semibold text-tinta-forte"
                      />
                    </td>
                    <td>
                      <CelulaValor
                        linha={indice}
                        coluna="realizado-receita"
                        rotulo={`${ROTULO_CENARIO_RECEITA.realizado} de ${daLinha}`}
                        desabilitada={!podeEditar}
                        centavos={receita.valorRealizadoCentavos}
                        permiteVazio
                        aoGravar={(valor) =>
                          editar.mutate({ id: receita.id, mudanca: { valorRealizadoCentavos: valor } })
                        }
                        className={recebida ? 'font-semibold text-apurado' : 'text-tinta2'}
                      />
                    </td>
                    <td className="px-2.5">
                      <EtiquetaDeRecebimento
                        receita={receita}
                        hoje={hoje}
                        podeEditar={podeEditar}
                        descricao={daLinha}
                        aoMudar={(mudanca) => editar.mutate({ id: receita.id, mudanca })}
                      />
                    </td>
                    <td className="pr-2">
                      <span className="flex items-center justify-end gap-1">
                        {/*
                          Receber confirma o previsto num clique; o campo
                          continua ali para quem recebeu valor diferente.
                          Aparece com o recebido VAZIO, ou com o dinheiro ainda
                          a caminho, e nesse caso marca que caiu hoje.
                        */}
                        {podeEditar && (!recebida || aguardandoRecebimento(receita)) ? (
                          <Botao
                            variante="secundario"
                            tamanho="xs"
                            onClick={() =>
                              editar.mutate({
                                id: receita.id,
                                mudanca: {
                                  valorRealizadoCentavos:
                                    receita.valorRealizadoCentavos ?? receita.valorPrevistoCentavos,
                                  ...(aguardandoRecebimento(receita) && { caiuHoje: true as const }),
                                },
                              })
                            }
                            title={`Recebi ${daLinha}`}
                          >
                            <IconeConfere className="size-3.5" />
                            Receber
                          </Botao>
                        ) : null}
                        {/* Mouse: mover e lixeira acendem no hover. */}
                        {podeEditar && agrupado ? (
                          <span className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:hidden">
                            <MoverParaCategoria
                              rotulo={`Mover ${daLinha} para outra categoria`}
                              opcoes={opcoesDeCategoria}
                              aoMover={(categoriaId) =>
                                editar.mutate({ id: receita.id, mudanca: { categoriaId } })
                              }
                            />
                          </span>
                        ) : null}
                        {podeEditar ? (
                          <button
                            type="button"
                            onClick={() => excluir(receita.id)}
                            aria-label={`Excluir ${daLinha}`}
                            className="grid size-7 place-items-center rounded-[8px] text-tinta3 opacity-0 hover:bg-critico-suave hover:text-critico group-hover:opacity-100 focus:opacity-100 [@media(hover:none)]:hidden"
                          >
                            <IconeLixeira className="size-4" />
                          </button>
                        ) : null}
                        {/* Toque: os dois num "⋯" (menu-da-linha-no-toque.tsx). */}
                        {podeEditar ? (
                          <span className="hidden [@media(hover:none)]:contents">
                            <MenuDaLinhaNoToque
                              rotulo={daLinha}
                              opcoesDeCategoria={agrupado ? opcoesDeCategoria : undefined}
                              aoMover={(categoriaId) =>
                                editar.mutate({ id: receita.id, mudanca: { categoriaId } })
                              }
                              aoExcluir={() => excluir(receita.id)}
                            />
                          </span>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                )
              })}

              {/*
                Vendas externas também são receita, e entram aqui sozinhas — a
                linha fixa diz isso e leva para a aba onde se registra uma.
              */}
              {agrupado && comVendasExternas && !temGrupoDeVendas ? (
                <tr>
                  <td className="fixa-alca" />
                  <td className="fixa-descricao py-3 !pl-2.5">
                    <span className="flex items-center gap-2.5">
                      <span aria-hidden className="size-2.5 rounded-[3px] bg-tinta4" />
                      <span className="text-base font-semibold text-tinta2">
                        {NOME_CATEGORIA_VENDA_EXTERNA}
                      </span>
                      <Contador valor={0} />
                    </span>
                  </td>
                  <td className="px-2.5 text-xs text-tinta3">entram sozinhas daqui</td>
                  <td className="num px-2.5 text-right text-sm text-tinta3">0,00</td>
                  <td className="px-2.5 text-right text-tinta3">—</td>
                  <td className="px-2.5 text-xs text-tinta3">nenhuma salva</td>
                  <td className="pr-4 text-right">
                    {aoIrParaVendas ? (
                      <button
                        type="button"
                        onClick={aoIrParaVendas}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-acento hover:underline"
                      >
                        Registrar venda <IconeSetaExterna className="size-3.5" />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ) : null}
            </tbody>
            <tfoot>
              <tr className="bg-afundado">
                <td className="fixa-alca" />
                <td className="fixa-descricao px-2.5 py-3 text-sm font-semibold text-tinta2">
                  Total · {plural(receitas.length, 'linha', 'linhas')}
                  {totais.bilheteria > 0 ? (
                    <span className="ml-2 font-normal text-tinta3">
                      bilheteria <Valor centavos={totais.bilheteria} semSimbolo />
                    </span>
                  ) : null}
                </td>
                {/* Categoria (Lista) ou Parte da receita (Pastas). */}
                <td />
                <td className="px-2.5 py-3 text-right">
                  <Valor centavos={totais.previsto} destacado semSimbolo className="text-tinta-forte" />
                </td>
                <td className="px-2.5 py-3 text-right">
                  <Valor centavos={totais.realizado} destacado semSimbolo className="text-tinta2" />
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {modais}
    </section>
  )
}

function Total({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-end gap-0.5">
      <dt className="text-2xs text-tinta3">{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * A receita como cartão, no celular. Reusa as mesmas células e o mesmo `editar`
 * da tabela — salvar e a atualização otimista são idênticos.
 */
function CartaoDeReceita({
  receita,
  indice,
  total,
  hoje,
  podeEditar,
  opcoesDeCategoria,
  aoEditar,
  aoExcluir,
  aoMover,
}: {
  receita: ReceitaVisivel
  indice: number
  total: number
  hoje: string
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  aoEditar: (mudanca: EntradaAtualizarReceita) => void
  aoExcluir: () => void
  aoMover: (direcao: -1 | 1) => void
}) {
  const daLinha = receita.descricao.trim() || `linha ${indice + 1}`

  return (
    <li className="rounded-[var(--raio-medio)] border border-linha bg-afundado p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        {/*
          Legenda, não caixa: a marca é da categoria e se edita em Cadastros.
          Continua visível porque ela muda o ticket médio, e número que muda por
          motivo invisível é número em que ninguém confia.
        */}
        <span className="text-xs text-tinta3">
          {receita.ehBilheteria ? 'Conta no ticket médio' : ''}
        </span>

        {podeEditar ? (
          <span className="flex items-center gap-1">
            <SetasDeOrdem indice={indice} total={total} rotulo={daLinha} aoMover={aoMover} />
            <button
              type="button"
              onClick={aoExcluir}
              aria-label={`Excluir ${daLinha}`}
              className="alvo-de-toque grid size-8 place-items-center rounded-[var(--raio)] border border-linha text-tinta3 hover:border-critico/50 hover:text-negativo"
            >
              <span aria-hidden>×</span>
            </button>
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5">
        <CampoDoCartao rotulo="Categoria">
          <CelulaSelecao
            linha={indice}
            coluna="categoria-receita"
            rotulo={`Categoria de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={receita.categoriaId}
            opcoes={opcoesDeCategoria}
            aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Descrição">
          <CelulaTexto
            linha={indice}
            coluna="descricao-receita"
            rotulo={`Descrição de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={receita.descricao}
            placeholder="Descreva a receita"
            aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
            className="text-right"
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Previsto">
          <CelulaValor
            linha={indice}
            coluna="previsto"
            rotulo={`Previsto de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={receita.valorPrevistoCentavos}
            aoGravar={(valor) => aoEditar({ valorPrevistoCentavos: valor ?? 0 })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo={ROTULO_CENARIO_RECEITA.realizado}>
          <CelulaValor
            linha={indice}
            coluna="realizado-receita"
            rotulo={`${ROTULO_CENARIO_RECEITA.realizado} de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={receita.valorRealizadoCentavos}
            permiteVazio
            aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Situação">
          <span className="flex justify-end">
            <EtiquetaDeRecebimento
              receita={receita}
              hoje={hoje}
              podeEditar={podeEditar}
              descricao={daLinha}
              aoMudar={aoEditar}
            />
          </span>
        </CampoDoCartao>
      </div>
    </li>
  )
}
