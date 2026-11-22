'use client'

import { useMemo, useState } from 'react'
import { FormularioDeCategoria } from '@/components/cadastros/formulario-de-categoria'
import { FormularioDePessoa } from '@/components/cadastros/formulario-de-pessoa'
import { Contador, Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { IconeChevron, IconeInfo, IconeLixeira, IconeMais, IconeRecibo } from '@/components/ui/icones'
import { PontoDeCategoria } from '@/components/ui/identidade'
import { ControleSegmentado } from '@/components/ui/segmentado'
import { formatarDataCurta } from '@/lib/dates'
import { Botao } from '@/components/ui/botao'
import { aplicarBps, formatarPercentual, somarLista } from '@/lib/money'
import { cn, iniciais, plural } from '@/lib/ui'
import {
  ROTULO_CENARIO_CUSTO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_TIPO_VALOR,
  type EntradaAtualizarCusto,
} from '@/modules/custos/schema'
import type { CustoVisivel } from '@/modules/custos/types'
import { servePara } from '@/modules/categorias/schema'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { AjustesDeTela } from '@/lib/ajustes'
import { VALOR_UNICO } from '@/modules/relatorios/domain/cenario'
import type { PessoaParaSelecao } from '@/modules/pessoas/types'
import { AdicionarPorCategoria } from './adicionar-por-categoria'
import { CampoDoCartao, SetasDeOrdem } from './cartao'
import { CelulaCalculada, CelulaData, CelulaSelecao, CelulaTexto, CelulaValor } from './celula'
import { useEhCompacto } from './usar-largura'
import { useCustosDoEvento } from './usar-custos'
import { MoverParaCategoria } from './mover-para-categoria'
import { MenuDaLinhaNoToque } from './menu-da-linha-no-toque'
import { BotaoDeDensidade, useDensidadeDaGrade } from './densidade'
import { usePreferencia } from '@/components/providers/preferencias'
import { usePodeCadastrar } from '@/components/providers/permissoes'

/**
 * Grade de custos do evento.
 *
 * Requisitos da seção 8 implementados aqui:
 *  - Tab, Enter e Esc: em components/grades/celula.tsx
 *  - escolher pessoa preenche o orçado com o valor padrão dela, se vazio
 *  - totais recalculam NO CLIENTE, instantaneamente
 *  - salvar dispara PATCH da linha isolada, com atualização otimista
 *  - adicionar linha insere no fim e foca a primeira célula
 *  - reordenar por arrastar
 *
 * Nada aqui chama revalidatePath. A única fonte de verdade da tela é o cache do
 * TanStack Query, atualizado linha a linha por `useCustosDoEvento` — o mesmo
 * hook que a aba de contas a pagar usa.
 */

/**
 * Valor da opção "Cadastrar pessoa…" no seletor de pessoa da linha. Não é id:
 * escolher esta opção abre o formulário de pessoa em vez de gravar a célula.
 */
const CADASTRAR_PESSOA = '__cadastrar-pessoa__'
export function GradeDeCustos({
  eventoId,
  inicial,
  categorias,
  pessoas,
  receitaBrutaOrcada,
  receitaBrutaRealizada,
  podeEditar,
  ajustes,
}: {
  eventoId: string
  inicial: CustoVisivel[]
  categorias: CategoriaVisivel[]
  pessoas: PessoaParaSelecao[]
  receitaBrutaOrcada: number
  receitaBrutaRealizada: number
  podeEditar: boolean
  /**
   * Quantas colunas esta organização quer. Dois ajustes mordem aqui:
   * `mostrarPessoaNoCusto` tira uma coluna de 12rem que fica vazia em bebida,
   * estrutura e taxas; `usarOrcamento` decide se a linha tem duas colunas de
   * dinheiro ou uma. Ver lib/ajustes.ts.
   */
  ajustes: AjustesDeTela
}) {
  const ehCompacto = useEhCompacto()
  const { custos, editar, adicionar, excluir, reordenarLocalmente, mover } = useCustosDoEvento(
    eventoId,
    inicial,
  )
  const [arrastando, setArrastando] = useState<number | null>(null)
  // Agrupado é o padrão: é como se lê um orçamento de festa.
  // Pastas ou Lista, lembrado entre visitas (lib/preferencias.ts).
  const [modoDaGrade, setModoDaGrade] = usePreferencia('custos.modo', 'pastas', ['pastas', 'lista'])
  const agrupado = modoDaGrade === 'pastas'
  const [densidade, alternarDensidade] = useDensidadeDaGrade()

  /*
   * MODO ORÇAMENTO
   *
   * Ligado, a linha tem duas colunas de dinheiro: Previsto e Valor final.
   * Desligado, tem UMA, chamada Valor — e o segundo número não sai do banco,
   * só para de ser digitável aqui.
   *
   * Por que isso basta, e por que não foi preciso mexer em cálculo nenhum: o
   * botão "Pagar" da própria linha JÁ preenche o valor final com o previsto.
   * Quem não planeja orçamento digita um número e clica em Pagar quando o
   * dinheiro sai — e previsto, final e pago ficam coerentes sem que a tela
   * tenha mostrado três campos.
   *
   * A tentação era a coluna única escrever os DOIS campos de uma vez. Seria
   * errado: `temRealizado` passaria a ser verdadeiro em toda festa, e uma festa
   * de dezembro apareceria como apurada em novembro, em lima, no Início e no
   * comparativo. Ver relatorios/domain/calculos.ts.
   *
   * O que se perde: registrar que o cachê foi previsto em 1.000 e fechou em
   * 1.200. É a troca que o ajuste oferece — e quem precisa disso religa o
   * orçamento e encontra os dois campos como os deixou.
   */
  const comOrcamento = ajustes.usarOrcamento
  const mostrarPessoa = ajustes.mostrarPessoaNoCusto

  /*
   * O mínimo da tabela é a soma das larguras declaradas MAIS o que a coluna de
   * ações precisa — e muda com os ajustes e com o modo. A conta antiga (66rem)
   * esquecia as ações: a coluna sem largura ficava com o que sobrava, e num
   * notebook de 1280–1366 px sobrava quase nada. Com o conteúdo alinhado à
   * direita, "Pagar" e "Mover" transbordavam PARA A ESQUERDA, por cima da
   * Situação — o print do Daniel. Esquecia também a coluna Categoria do modo Lista.
   *
   * Ações: Pagar ou Desfazer (~4,2rem) + mover (1,75) + lixeira (1,75) + vãos e
   * respiro. Sem o mover, no modo Lista. Medido, não estimado (seção 8).
   */
  const ACOES = agrupado ? 9.5 : 7.5
  const minimoDaTabela =
    2.25 + 15.5 + 8 + 8 + 6 + 8 +
    (agrupado ? 0 : 9) +
    (mostrarPessoa ? 12 : 0) +
    (comOrcamento ? 7 : 0) +
    ACOES
  const [recolhidas, setRecolhidas] = useState<Set<string>>(() => new Set())

  /*
   * Categorias e pessoas cadastradas DAQUI, pelos atalhos "Nova categoria…" e
   * "Cadastrar pessoa…". As listas da grade chegam do servidor como prop; o
   * que nasce aqui entra numa lista local até a próxima visita, para a linha
   * já mostrar o nome sem esperar o servidor remontar a tela.
   */
  const [categoriasNovas, setCategoriasNovas] = useState<CategoriaVisivel[]>([])
  const [pessoasNovas, setPessoasNovas] = useState<PessoaParaSelecao[]>([])
  const [criandoCategoria, setCriandoCategoria] = useState(false)
  const podeCadastrar = usePodeCadastrar()
  /** Id do custo que pediu "Cadastrar pessoa…": a pessoa nova vai para ele. */
  const [cadastrandoPessoaPara, setCadastrandoPessoaPara] = useState<string | null>(null)

  const todasAsCategorias = useMemo(
    () => [...categorias, ...categoriasNovas.filter((nova) => !categorias.some((c) => c.id === nova.id))],
    [categorias, categoriasNovas],
  )
  const todasAsPessoas = useMemo(
    () => [...pessoas, ...pessoasNovas.filter((nova) => !pessoas.some((p) => p.id === nova.id))],
    [pessoas, pessoasNovas],
  )
  /** As que servem ao evento: são as que o "Adicionar custo" oferece. */
  const categoriasDoEvento = useMemo(
    () => todasAsCategorias.filter((categoria) => servePara(categoria.uso, 'evento')),
    [todasAsCategorias],
  )

  /**
   * Totais no cliente, na hora. É a diferença entre a grade parecer uma
   * planilha e parecer um formulário lento.
   */
  const totais = useMemo(() => {
    const fixoOrcado = somarLista(
      custos.filter((c) => c.tipoValor === 'fixo').map((c) => c.valorOrcadoCentavos),
    )
    const fixoRealizado = somarLista(
      custos.filter((c) => c.tipoValor === 'fixo').map((c) => c.valorRealizadoCentavos ?? 0),
    )
    const percentualOrcado = somarLista(
      custos
        .filter((c) => c.tipoValor === 'percentual')
        .map((c) => aplicarBps(receitaBrutaOrcada, c.percentualBps)),
    )
    const percentualRealizado = somarLista(
      custos
        .filter((c) => c.tipoValor === 'percentual')
        .map((c) => aplicarBps(receitaBrutaRealizada, c.percentualBps)),
    )
    return {
      orcado: fixoOrcado + percentualOrcado,
      realizado: fixoRealizado + percentualRealizado,
      pendentes: custos.filter((c) => c.statusPagamento === 'pendente').length,
    }
  }, [custos, receitaBrutaOrcada, receitaBrutaRealizada])

  /**
   * As pastas por categoria.
   *
   * Agrupar é o padrão porque é como o produtor pensa o orçamento de uma festa
   * ("quanto foi de atração?", "quanto de estrutura?") — uma lista plana de 30
   * linhas obriga a somar de cabeça o que o subtotal já responde.
   *
   * **A ordem dentro do grupo continua sendo a `ordem` gravada.** O agrupamento
   * não reescreve nada no banco: ele só reordena a leitura. Por isso, no modo
   * agrupado, arrastar sai de cena e a reordenação passa a ser por setas que
   * movem a linha DENTRO da categoria dela — arrastar uma linha para outro grupo
   * daria a entender que a categoria mudou junto, o que não acontece.
   */
  const grupos = useMemo(() => {
    const porCategoria = new Map<
      string,
      { nome: string; cor: string | null; itens: Array<{ custo: CustoVisivel; indice: number }> }
    >()

    custos.forEach((custo, indice) => {
      const atual = porCategoria.get(custo.categoriaId)
      if (atual) atual.itens.push({ custo, indice })
      else
        porCategoria.set(custo.categoriaId, {
          nome: custo.categoriaNome,
          cor: custo.categoriaCor,
          itens: [{ custo, indice }],
        })
    })

    return [...porCategoria.entries()].map(([categoriaId, dados]) => {
      const fixoOrcado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'fixo')
          .map(({ custo }) => custo.valorOrcadoCentavos),
      )
      const percentualOrcado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'percentual')
          .map(({ custo }) => aplicarBps(receitaBrutaOrcada, custo.percentualBps)),
      )
      const fixoRealizado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'fixo')
          .map(({ custo }) => custo.valorRealizadoCentavos ?? 0),
      )
      const percentualRealizado = somarLista(
        dados.itens
          .filter(({ custo }) => custo.tipoValor === 'percentual')
          .map(({ custo }) => aplicarBps(receitaBrutaRealizada, custo.percentualBps)),
      )
      return {
        categoriaId,
        nome: dados.nome,
        cor: dados.cor,
        itens: dados.itens,
        orcado: fixoOrcado + percentualOrcado,
        realizado: fixoRealizado + percentualRealizado,
        pago: somarLista(dados.itens.map(({ custo }) => custo.valorPagoCentavos ?? 0)),
        pendentes: dados.itens.filter(({ custo }) => custo.statusPagamento === 'pendente').length,
      }
    })
  }, [custos, receitaBrutaOrcada, receitaBrutaRealizada])

  /**
   * Move uma linha para cima/baixo DENTRO da categoria dela.
   *
   * Troca de lugar com a linha vizinha do mesmo grupo no array plano — assim a
   * `ordem` gravada continua global e coerente, e o efeito visual é o esperado:
   * a linha anda dentro da pasta, não pula para outra.
   */
  function moverNoGrupo(indice: number, direcao: -1 | 1) {
    const alvo = custos[indice]
    if (!alvo) return
    const vizinho =
      direcao === -1
        ? [...custos.slice(0, indice)].reverse().find((c) => c.categoriaId === alvo.categoriaId)
        : custos.slice(indice + 1).find((c) => c.categoriaId === alvo.categoriaId)
    if (!vizinho) return

    const posicaoVizinho = custos.findIndex((c) => c.id === vizinho.id)
    const reordenados = [...custos]
    reordenados[indice] = vizinho
    reordenados[posicaoVizinho] = alvo
    reordenarLocalmente(reordenados)
  }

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
  /**
   * As linhas que ainda não foram pagas.
   *
   * O critério é o STATUS, não o valor preenchido. A versão anterior olhava
   * `valorRealizadoCentavos === null` e chamava a ação de "repetir o previsto",
   * o que descrevia o mecanismo em vez do ato: o produtor não quer repetir
   * número, quer dizer que pagou. Linha com valor digitado mas ainda pendente
   * ficava de fora da ação, que é justamente uma que ele quer marcar.
   */
  const naoPagos = custos.filter((custo) => custo.statusPagamento !== 'pago')

  /**
   * Marca todas como pagas, preenchendo o valor de quem está vazio.
   *
   * Mesmas travas da marcação linha a linha: não sobrescreve valor já digitado,
   * e não escreve em linha percentual, cujo realizado é calculado sobre a
   * receita e não digitado (DESAFIOS.md 1.4).
   */
  function marcarTodosPagos() {
    for (const custo of naoPagos) {
      const precisaPreencher =
        custo.tipoValor === 'fixo' && custo.valorRealizadoCentavos === null
      editar.mutate({
        id: custo.id,
        mudanca: {
          statusPagamento: 'pago',
          ...(precisaPreencher && { valorRealizadoCentavos: custo.valorOrcadoCentavos }),
        },
      })
    }
  }

  /*
   * Só as categorias que servem ao evento (uso "Evento" ou "Evento e fixo").
   * As que já estão em uso nesta grade ficam, mesmo marcadas só como fixo —
   * senão a linha perderia o próprio valor no seletor.
   */
  const opcoesDeCategoria = useMemo(() => {
    const emUso = new Set(custos.map((custo) => custo.categoriaId))
    return todasAsCategorias
      .filter((categoria) => servePara(categoria.uso, 'evento') || emUso.has(categoria.id))
      .map((categoria) => ({ valor: categoria.id, rotulo: categoria.nome }))
  }, [todasAsCategorias, custos])

  const opcoesDePessoa = useMemo(
    () => [
      ...todasAsPessoas.map((pessoa) => ({ valor: pessoa.id, rotulo: pessoa.nome })),
      // Por último, como no seletor de local do evento: cadastrar sem sair da grade.
      ...(podeEditar && podeCadastrar ? [{ valor: CADASTRAR_PESSOA, rotulo: '+ Cadastrar pessoa…' }] : []),
    ],
    [todasAsPessoas, podeEditar, podeCadastrar],
  )

  /**
   * Vincular pessoa preenche o previsto com o valor padrão dela, mas só se o
   * campo estiver vazio: nunca sobrescreve número já digitado. Linha
   * percentual fica de fora — o valor dela é calculado sobre a receita.
   */
  function vincularPessoa(custo: CustoVisivel, pessoaId: string | null, escolhida?: PessoaParaSelecao) {
    const preencheValor =
      escolhida?.valorPadraoCentavos != null &&
      custo.valorOrcadoCentavos === 0 &&
      custo.tipoValor === 'fixo'
    editar.mutate({
      id: custo.id,
      mudanca: {
        pessoaId,
        ...(preencheValor ? { valorOrcadoCentavos: escolhida.valorPadraoCentavos as number } : {}),
      },
    })
  }

  function escolherPessoa(custo: CustoVisivel, valor: string | null) {
    if (valor === CADASTRAR_PESSOA) {
      setCadastrandoPessoaPara(custo.id)
      return
    }
    vincularPessoa(custo, valor, todasAsPessoas.find((pessoa) => pessoa.id === valor))
  }

  /**
   * A linha nasce NA categoria escolhida, no fim da lista. Se a pasta dela
   * estava recolhida, abre — senão a linha nova nasceria invisível.
   */
  function adicionarLinha(categoriaId: string) {
    setRecolhidas((atuais) => {
      if (!atuais.has(categoriaId)) return atuais
      const proximas = new Set(atuais)
      proximas.delete(categoriaId)
      return proximas
    })
    const posicaoNova = custos.length
    adicionar.mutate(categoriaId, {
      onSuccess: () => {
        // Insere no fim e foca a primeira célula da linha nova (seção 8).
        requestAnimationFrame(() => {
          const alvo = document.querySelector<HTMLElement>(
            `[data-linha="${posicaoNova}"][data-coluna="descricao"]`,
          )
          alvo?.focus()
          if (alvo instanceof HTMLInputElement) alvo.select()
        })
      },
    })
  }

  function soltarEm(destino: number) {
    if (arrastando === null || arrastando === destino) return
    const reordenados = [...custos]
    const [movida] = reordenados.splice(arrastando, 1)
    if (movida) reordenados.splice(destino, 0, movida)
    reordenarLocalmente(reordenados)
    setArrastando(null)
  }

  const totalPago = somarLista(custos.map((custo) => custo.valorPagoCentavos ?? 0))
  const totalEmAberto = Math.max(0, totais.orcado - totalPago)

  const barraDeFerramentas = (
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
      <span className="text-xs text-tinta3">
        {plural(custos.length, 'linha', 'linhas')} · {plural(grupos.length, 'categoria', 'categorias')}
      </span>
      <BotaoDeDensidade densidade={densidade} alternar={alternarDensidade} />

      <div className="ml-auto flex flex-wrap items-center gap-x-5 gap-y-3">
        <dl className="flex items-end gap-5">
          <Total rotulo={comOrcamento ? ROTULO_CENARIO_CUSTO.orcado : VALOR_UNICO}>
            <Valor centavos={totais.orcado} className="text-sm font-semibold text-tinta-forte" />
          </Total>
          {comOrcamento ? (
            <Total rotulo={ROTULO_CENARIO_CUSTO.realizado}>
              <Valor centavos={totalPago} className="text-sm font-semibold text-tinta2" />
            </Total>
          ) : null}
          <Total rotulo="Em aberto">
            <Valor
              centavos={totalEmAberto}
              className={cn('text-sm font-semibold', totalEmAberto > 0 ? 'text-atencao' : 'text-tinta2')}
            />
          </Total>
        </dl>
        <span aria-hidden className="hidden h-8 w-px bg-linha lg:block" />
        {agrupado && grupos.length > 0 ? (
          <Botao
            variante="fantasma"
            tamanho="sm"
            onClick={() =>
              setRecolhidas((atuais) =>
                atuais.size === 0 ? new Set(grupos.map((grupo) => grupo.categoriaId)) : new Set(),
              )
            }
          >
            {recolhidas.size === 0 ? 'Recolher todas' : 'Expandir todas'}
          </Botao>
        ) : null}
        {podeEditar && naoPagos.length > 0 ? (
          <Botao
            variante="fantasma"
            tamanho="sm"
            onClick={marcarTodosPagos}
            title="Preenche o pago com o previsto onde estiver vazio"
          >
            Marcar {naoPagos.length === 1 ? 'a conta como paga' : 'todas pagas'}
          </Botao>
        ) : null}
        {podeEditar ? (
          <AdicionarPorCategoria
            rotulo="Adicionar custo"
            categorias={categoriasDoEvento}
            aoEscolher={adicionarLinha}
            aoCriarCategoria={() => setCriandoCategoria(true)}
          />
        ) : null}
      </div>
    </div>
  )

  /** Os cadastros rápidos, abertos por cima da grade nos dois estados dela. */
  const modais = (
    <>
      {criandoCategoria ? (
        <FormularioDeCategoria
          natureza="custo"
          aoFechar={() => setCriandoCategoria(false)}
          aoCriar={(categoria) => {
            setCategoriasNovas((atuais) => [...atuais, categoria])
            adicionarLinha(categoria.id)
          }}
        />
      ) : null}
      {cadastrandoPessoaPara !== null ? (
        <FormularioDePessoa
          aberto
          pessoa={null}
          aoFechar={() => setCadastrandoPessoaPara(null)}
          aoSalvar={(salva) => {
            const nova: PessoaParaSelecao = {
              id: salva.id,
              nome: salva.nome,
              valorPadraoCentavos: salva.valorPadraoCentavos,
            }
            setPessoasNovas((atuais) => [...atuais, nova])
            const custo = custos.find((item) => item.id === cadastrandoPessoaPara)
            if (custo) vincularPessoa(custo, nova.id, nova)
          }}
        />
      ) : null}
    </>
  )

  if (custos.length === 0) {
    return (
      <section className="solido mt-5 rounded-[var(--raio-grande)]">
        {modais}
        <Vazio
          icone={<IconeRecibo />}
          titulo="Nenhum custo lançado"
          descricao={
            comOrcamento
              ? `Comece pelo cachê da atração: ${ROTULO_CENARIO_CUSTO.orcado.toLowerCase()} é o que você planeja gastar, ${ROTULO_CENARIO_CUSTO.realizado.toLowerCase()} é quanto acabou sendo. No próximo evento, duplicar já traz tudo isso pronto.`
              : 'Comece pelo cachê da atração. Um valor por linha, e o botão Pagar quando o dinheiro sair. No próximo evento, duplicar já traz tudo isso pronto.'
          }
          acao={
            podeEditar ? (
              <AdicionarPorCategoria
                rotulo="Adicionar custo"
                variante="secundario"
                tamanho="md"
                categorias={categoriasDoEvento}
                aoEscolher={adicionarLinha}
                aoCriarCategoria={() => setCriandoCategoria(true)}
              />
            ) : null
          }
        />
      </section>
    )
  }

  return (
    <section className="solido mt-5 rounded-[var(--raio-grande)]">
      {/*
        Celular: um cartão por custo, empilhado. Mesmo dado, outra interface —
        a tabela densa rolava na horizontal e escondia justamente as colunas de
        valor. Os dois lados compartilham as MESMAS células e o MESMO hook.
      */}
      {ehCompacto ? (
        <>
          <ul className="flex flex-col gap-2 p-2">
            {custos.map((custo, indice) => (
              <CartaoDeCusto
                key={custo.id}
                custo={custo}
                indice={indice}
                total={custos.length}
                podeEditar={podeEditar}
                opcoesDeCategoria={opcoesDeCategoria}
                opcoesDePessoa={opcoesDePessoa}
                mostrarPessoa={mostrarPessoa}
                comOrcamento={comOrcamento}
                receitaBrutaRealizada={receitaBrutaRealizada}
                aoEscolherPessoa={(valor) => escolherPessoa(custo, valor)}
                aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
                aoExcluir={() => excluir(custo.id)}
                aoMover={(direcao) => mover(indice, direcao)}
              />
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-linha px-4 py-3 text-sm">
            <span className="font-medium text-tinta2">
              Total · {plural(custos.length, 'linha', 'linhas')}
              {totais.pendentes > 0 ? (
                <span className="ml-2 text-atencao">{totais.pendentes} em aberto</span>
              ) : null}
            </span>
            <Valor centavos={totais.orcado} destacado />
          </div>
          {podeEditar ? (
            <div className="border-t border-linha px-3 py-3">
              <AdicionarPorCategoria
                rotulo="Adicionar custo"
                className="w-full"
                categorias={categoriasDoEvento}
                aoEscolher={adicionarLinha}
                aoCriarCategoria={() => setCriandoCategoria(true)}
              />
            </div>
          ) : null}
        </>
      ) : (
        <>
          {barraDeFerramentas}

          <div className="rolagem-lateral overflow-x-auto">
            {/*
              O mínimo é a soma das colunas: a grade rola de lado quando a
              janela não comporta, e nenhuma coluna corta um número.
            */}
            <table
              data-densidade={densidade}
              className="grade-densa w-full"
              style={{ minWidth: `${minimoDaTabela}rem` }}
            >
              <thead>
                <tr>
                  <th className="fixa-alca w-9" />
                  <th className="fixa-descricao w-[15.5rem] !pl-2.5">
                    {agrupado ? 'Categoria · descrição' : 'Descrição'}
                  </th>
                  {agrupado ? null : <th className="w-36">Categoria</th>}
                  {mostrarPessoa ? <th className="w-48">Pessoa</th> : null}
                  <th className="w-32">Tipo</th>
                  <th className="w-32">Vence</th>
                  {/*
                    As duas larguras trocaram de lugar quando a coluna "Pago"
                    virou "Valor final": medido com Archivo 600 a 11px e o
                    espacejamento do cabeçalho, "Previsto" pede 5,50rem,
                    "Valor final" 6,77rem e "Valor" 4,06rem. Soma zero no
                    min-width. Ver CLAUDE.md seção 8, "Meça, não estime".
                  */}
                  <th className="w-24 text-right">
                    {comOrcamento ? ROTULO_CENARIO_CUSTO.orcado : VALOR_UNICO}
                  </th>
                  {comOrcamento ? (
                    <th className="w-28 text-right">{ROTULO_CENARIO_CUSTO.realizado}</th>
                  ) : null}
                  <th className="w-32">Situação</th>
                  {/* Sem largura: é ESTA que absorve a sobra (table-layout no globals.css). */}
                  <th />
                </tr>
              </thead>

              {agrupado ? (
                grupos.map((grupo) => {
                  const recolhida = recolhidas.has(grupo.categoriaId)
                  const primeiraData = grupo.itens
                    .map(({ custo }) => custo.dataVencimento)
                    .filter((data): data is string => data !== null)
                    .sort()[0]
                  return (
                    <tbody key={grupo.categoriaId}>
                      {/*
                        O cabeçalho do grupo tem silhueta própria — degrau de
                        superfície, nome em negrito e contador — para não ler como
                        uma linha de custo chamada "Atração".
                      */}
                      <tr className="linha-de-grupo bg-white/[0.025] hover:!bg-white/[0.04]">
                        <td className="fixa-alca text-center">
                          <button
                            type="button"
                            onClick={() => alternarGrupo(grupo.categoriaId)}
                            aria-expanded={!recolhida}
                            aria-label={`${recolhida ? 'Abrir' : 'Fechar'} ${grupo.nome}`}
                            className="alvo-de-toque grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-tinta focus-visible:outline-2 focus-visible:outline-foco"
                          >
                            <IconeChevron
                              className={cn(
                                'size-4 transition-transform duration-[var(--dur-1)]',
                                recolhida ? 'rotate-0' : 'rotate-90',
                              )}
                            />
                          </button>
                        </td>
                        {/*
                          O nome do grupo mora na coluna da descrição (que gruda à
                          esquerda) e o resto — pessoa e tipo — numa célula vazia.
                          Numa célula só de três colunas, a parte grudada teria
                          largura diferente da das linhas de custo.
                        */}
                        <td className="fixa-descricao py-3 !pl-2.5">
                          <button
                            type="button"
                            onClick={() => alternarGrupo(grupo.categoriaId)}
                            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco"
                          >
                            <PontoDeCategoria nome={grupo.nome} cor={grupo.cor} />
                            <span className="text-base font-semibold text-tinta-forte">{grupo.nome}</span>
                            <Contador valor={grupo.itens.length} />
                          </button>
                        </td>
                        <td colSpan={mostrarPessoa ? 2 : 1} />
                        <td className="num px-2.5 text-xs text-tinta3">
                          {primeiraData ? formatarDataCurta(primeiraData).replace(/^\w+, /, '') : ''}
                        </td>
                        <td className="px-2.5 text-right">
                          <Valor centavos={grupo.orcado} semSimbolo className="text-sm font-semibold text-tinta-forte" />
                        </td>
                        {/*
                          A segunda cifra só existe com o orçamento ligado, como a
                          coluna dela. Sem isto o cabeçalho da pasta tinha uma
                          célula a mais que as linhas, e "em aberto" caía fora da
                          coluna Situação.
                        */}
                        {comOrcamento ? (
                          <td className="px-2.5 text-right">
                            <Valor centavos={grupo.pago} semSimbolo className="text-sm text-tinta2" />
                          </td>
                        ) : null}
                        <td className="px-2.5">
                          {grupo.pendentes > 0 ? (
                            <span className="flex items-center gap-1.5 text-xs font-medium text-atencao">
                              <span aria-hidden className="size-[5px] rounded-full bg-current" />
                              {grupo.pendentes} em aberto
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-xs font-medium text-acento">
                              <span aria-hidden className="size-[5px] rounded-full bg-current" />
                              Tudo pago
                            </span>
                          )}
                        </td>
                        <td className="pr-2 text-right">
                          {/* Dentro da pasta, a categoria já está dita: o "+" daqui não pergunta. */}
                          {podeEditar ? (
                            <button
                              type="button"
                              onClick={() => adicionarLinha(grupo.categoriaId)}
                              aria-label={`Adicionar custo em ${grupo.nome}`}
                              title={`Adicionar custo em ${grupo.nome}`}
                              className="alvo-de-toque inline-grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-white/[0.06] hover:text-acento focus-visible:outline-2 focus-visible:outline-foco"
                            >
                              <IconeMais className="size-4" />
                            </button>
                          ) : null}
                        </td>
                      </tr>

                      {!recolhida &&
                        grupo.itens.map(({ custo, indice }, posicao) => (
                          <LinhaDeCusto
                            key={custo.id}
                            custo={custo}
                            indice={indice}
                            podeEditar={podeEditar}
                            opcoesDeCategoria={opcoesDeCategoria}
                            opcoesDePessoa={opcoesDePessoa}
                            mostrarPessoa={mostrarPessoa}
                            comOrcamento={comOrcamento}
                            receitaBrutaRealizada={receitaBrutaRealizada}
                            aoEscolherPessoa={(valor) => escolherPessoa(custo, valor)}
                            arrastando={false}
                            aoIniciarArraste={() => undefined}
                            aoSoltar={() => undefined}
                            aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
                            aoExcluir={() => excluir(custo.id)}
                            ordemNoGrupo={{
                              posicao,
                              total: grupo.itens.length,
                              aoMover: (direcao) => moverNoGrupo(indice, direcao),
                            }}
                          />
                        ))}
                    </tbody>
                  )
                })
              ) : (
                <tbody>
                  {custos.map((custo, indice) => (
                    <LinhaDeCusto
                      key={custo.id}
                      custo={custo}
                      indice={indice}
                      podeEditar={podeEditar}
                      opcoesDeCategoria={opcoesDeCategoria}
                      opcoesDePessoa={opcoesDePessoa}
                      mostrarPessoa={mostrarPessoa}
                      comOrcamento={comOrcamento}
                      receitaBrutaRealizada={receitaBrutaRealizada}
                      aoEscolherPessoa={(valor) => escolherPessoa(custo, valor)}
                      arrastando={arrastando === indice}
                      aoIniciarArraste={() => setArrastando(indice)}
                      aoSoltar={() => soltarEm(indice)}
                      aoEditar={(mudanca) => editar.mutate({ id: custo.id, mudanca })}
                      aoExcluir={() => excluir(custo.id)}
                    />
                  ))}
                </tbody>
              )}
              <tfoot>
                <tr className="bg-afundado">
                  <td className="fixa-alca" />
                  <td className="fixa-descricao px-2.5 py-3 text-sm font-semibold text-tinta2">
                    Total · {plural(custos.length, 'linha', 'linhas')}
                  </td>
                  {/*
                    Categoria + pessoa + tipo + vence, menos o que o ajuste
                    escondeu. Errar aqui desalinha a linha de total das colunas
                    de dinheiro, que é o pior lugar para desalinhar.
                  */}
                  <td colSpan={(agrupado ? 3 : 4) - (mostrarPessoa ? 0 : 1)} />
                  <td className="px-2.5 py-3 text-right">
                    <Valor centavos={totais.orcado} destacado semSimbolo className="text-tinta-forte" />
                  </td>
                  {comOrcamento ? (
                    <td className="px-2.5 py-3 text-right">
                      <Valor centavos={totalPago} destacado semSimbolo className="text-tinta2" />
                    </td>
                  ) : null}
                  <td className="px-2.5 py-3 text-xs font-medium text-atencao">
                    {totais.pendentes > 0 ? `${totais.pendentes} em aberto` : ''}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {/*
        A ÚNICA explicação dos três dinheiros que existe na aplicação.
        Antes ela morava em comentário de código, o que serve ao programador e a
        ninguém mais: a tela mostrava três números parecidos e nenhuma frase
        dizendo qual é qual. Pé da tabela, uma linha, sem competir com o número.
      */}
      {custos.length > 0 ? (
        <p className="flex items-start gap-2 border-t border-linha-sutil px-5 py-4 text-xs leading-relaxed text-tinta3">
          <IconeInfo className="mt-px size-4 shrink-0" />
          {comOrcamento ? (
            <span>
              <span className="font-semibold text-tinta2">{ROTULO_CENARIO_CUSTO.orcado}</span> é o
              que você planejou gastar;{' '}
              <span className="font-semibold text-tinta2">{ROTULO_CENARIO_CUSTO.realizado}</span>,
              quanto o custo acabou sendo. O que já saiu do caixa é o{' '}
              <span className="font-semibold text-tinta2">pago</span>, e fica em Contas a pagar —
              um cachê de valor final R$ 1.200 com R$ 600 de sinal tem R$ 600 pagos.
            </span>
          ) : (
            <span>
              <span className="font-semibold text-tinta2">{VALOR_UNICO}</span> é quanto o custo é.
              Clicar em <span className="font-semibold text-tinta2">Pagar</span> registra que o
              dinheiro saiu. Para separar o que você planejou do que fechou, ligue{' '}
              <span className="font-semibold text-tinta2">Planejar orçamento antes</span> em
              Configurações.
            </span>
          )}
        </p>
      ) : null}
      {modais}
    </section>
  )

  function alternarGrupo(categoriaId: string) {
    setRecolhidas((atuais) => {
      const proximas = new Set(atuais)
      if (proximas.has(categoriaId)) proximas.delete(categoriaId)
      else proximas.add(categoriaId)
      return proximas
    })
  }
}

function Total({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-end gap-0.5">
      <dt className="text-2xs text-tinta3">{rotulo}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function LinhaDeCusto({
  custo,
  indice,
  podeEditar,
  opcoesDeCategoria,
  opcoesDePessoa,
  mostrarPessoa,
  comOrcamento,
  receitaBrutaRealizada,
  aoEscolherPessoa,
  arrastando,
  aoIniciarArraste,
  aoSoltar,
  aoEditar,
  aoExcluir,
  ordemNoGrupo,
}: {
  custo: CustoVisivel
  indice: number
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  opcoesDePessoa: Array<{ valor: string; rotulo: string }>
  mostrarPessoa: boolean
  comOrcamento: boolean
  receitaBrutaRealizada: number
  aoEscolherPessoa: (valor: string | null) => void
  arrastando: boolean
  aoIniciarArraste: () => void
  aoSoltar: () => void
  aoEditar: (mudanca: EntradaAtualizarCusto) => void
  aoExcluir: () => void
  /**
   * Presente = a linha está dentro de uma pasta de categoria. A alça de
   * arrastar dá lugar às setas, que movem só dentro do grupo — arrastar entre
   * grupos sugeriria que a categoria muda junto, o que não acontece.
   */
  ordemNoGrupo?: { posicao: number; total: number; aoMover: (direcao: -1 | 1) => void }
}) {
  const ehPercentual = custo.tipoValor === 'percentual'
  // Nome da linha para o leitor de tela. Linha recém-criada ainda não tem
  // descrição, e "linha 4" é melhor referência que string vazia.
  const daLinha = custo.descricao.trim() || `linha ${indice + 1}`

  /**
   * Pagar num clique: preenche o pago com o previsto quando está VAZIO. Linha
   * em que alguém já digitou outro valor (o fornecedor cobrou a mais) não é
   * sobrescrita, e linha percentual fica de fora — o realizado dela é
   * calculado sobre a receita (DESAFIOS.md 1.4).
   */
  function pagar() {
    const precisaPreencher = !ehPercentual && custo.valorRealizadoCentavos === null
    aoEditar({
      statusPagamento: 'pago',
      ...(precisaPreencher && { valorRealizadoCentavos: custo.valorOrcadoCentavos }),
    })
  }

  return (
    <tr
      draggable={podeEditar && !ordemNoGrupo}
      onDragStart={ordemNoGrupo ? undefined : aoIniciarArraste}
      onDragOver={ordemNoGrupo ? undefined : (evento) => evento.preventDefault()}
      onDrop={ordemNoGrupo ? undefined : aoSoltar}
      className={cn('group', arrastando && 'opacity-40')}
    >
      <td className="fixa-alca px-1 text-center">
        {ordemNoGrupo ? (
          podeEditar ? (
            <span className="flex items-center justify-center opacity-0 transition-opacity duration-[var(--dur-1)] group-hover:opacity-100 group-focus-within:opacity-100">
              <SetasDeOrdem
                compacta
                indice={ordemNoGrupo.posicao}
                total={ordemNoGrupo.total}
                rotulo={daLinha}
                aoMover={ordemNoGrupo.aoMover}
              />
            </span>
          ) : null
        ) : (
          <span
            aria-hidden
            className={cn(
              'select-none text-tinta3',
              podeEditar ? 'cursor-grab active:cursor-grabbing' : 'opacity-0',
            )}
            title="arraste para reordenar"
          >
            ⠿
          </span>
        )}
      </td>

      <td className={cn('fixa-descricao', ordemNoGrupo && 'pl-4')}>
        <CelulaTexto
          linha={indice}
          coluna="descricao"
          rotulo={`Descrição de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.descricao}
          placeholder="Descreva o custo"
          aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
          className="font-medium text-tinta-forte"
        />
      </td>

      {ordemNoGrupo ? null : (
        <td>
          <CelulaSelecao
            linha={indice}
            coluna="categoria"
            rotulo={`Categoria de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.categoriaId}
            opcoes={opcoesDeCategoria}
            aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          />
        </td>
      )}

      {mostrarPessoa ? (
        <td>
          <span className="flex items-center gap-1.5 pl-2.5">
            {custo.pessoaNome ? (
              <span
                aria-hidden
                className="grid size-6 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-2xs font-bold tracking-tight text-tinta2"
              >
                {iniciais(custo.pessoaNome)}
              </span>
            ) : null}
            <CelulaSelecao
              linha={indice}
              coluna="pessoa"
              rotulo={`Pessoa de ${daLinha}`}
              desabilitada={!podeEditar}
              valor={custo.pessoaId}
              placeholder="—"
              opcoes={opcoesDePessoa}
              aoGravar={aoEscolherPessoa}
              className={custo.pessoaNome ? '!pl-1' : '-ml-2.5'}
            />
          </span>
        </td>
      ) : null}

      <td>
        <CelulaSelecao
          linha={indice}
          coluna="tipo"
          rotulo={`Tipo de valor de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.tipoValor}
          opcoes={[
            { valor: 'fixo', rotulo: ROTULO_TIPO_VALOR.fixo },
            { valor: 'percentual', rotulo: ROTULO_TIPO_VALOR.percentual },
          ]}
          aoGravar={(valor) => valor && aoEditar({ tipoValor: valor as CustoVisivel['tipoValor'] })}
          className="text-xs font-semibold text-tinta2"
        />
      </td>

      <td>
        <CelulaData
          linha={indice}
          coluna="vencimento"
          rotulo={`Vencimento de ${daLinha}`}
          desabilitada={!podeEditar}
          valor={custo.dataVencimento}
          aoGravar={(valor) => aoEditar({ dataVencimento: valor })}
          className="text-xs"
        />
      </td>

      {/*
        Previsto: valor em centavos quando fixo, percentual quando variável.
        CelulaValor serve aos dois porque bps e centavos têm a mesma forma —
        inteiro com duas casas. Digitar "10,5" produz 1050, que em bps é 10,5%.
      */}
      <td>
        {ehPercentual ? (
          <CelulaValor
            linha={indice}
            coluna="orcado"
            rotulo={`${ROTULO_CENARIO_CUSTO.orcado} de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={custo.percentualBps}
            aoGravar={(valor) => aoEditar({ percentual: ((valor ?? 0) / 100).toFixed(2) })}
            className="font-semibold text-violeta"
          />
        ) : (
          <CelulaValor
            linha={indice}
            coluna="orcado"
            rotulo={`${ROTULO_CENARIO_CUSTO.orcado} de ${daLinha}`}
            desabilitada={!podeEditar}
            centavos={custo.valorOrcadoCentavos}
            aoGravar={(valor) => aoEditar({ valorOrcadoCentavos: valor ?? 0 })}
            className={cn(
              'font-semibold',
              custo.valorOrcadoCentavos === 0 ? 'text-atencao' : 'text-tinta-forte',
            )}
          />
        )}
      </td>

      {/*
        O valor final de um custo percentual é CALCULADO sobre a receita
        realizada, não digitado (ver relatorios/domain/calculos.ts).
      */}
      {comOrcamento ? (
        <td>
          {ehPercentual ? (
            <CelulaCalculada
              linha={indice}
              coluna="realizado"
              rotulo={`${ROTULO_CENARIO_CUSTO.realizado} de ${daLinha}`}
              titulo={`${formatarPercentual(custo.percentualBps)} da receita realizada`}
            >
              <Valor centavos={aplicarBps(receitaBrutaRealizada, custo.percentualBps)} semSimbolo />
            </CelulaCalculada>
          ) : (
            <CelulaValor
              linha={indice}
              coluna="realizado"
              rotulo={`${ROTULO_CENARIO_CUSTO.realizado} de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.valorRealizadoCentavos}
              permiteVazio
              aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
              className="text-tinta2"
            />
          )}
        </td>
      ) : null}

      <td className="px-2.5">
        <SituacaoDoCusto custo={custo} />
      </td>

      <td className="pr-2">
        {podeEditar ? (
          <span className="flex items-center justify-end gap-1 opacity-0 transition-opacity duration-[var(--dur-1)] group-hover:opacity-100 group-focus-within:opacity-100">
            {custo.statusPagamento === 'pago' ? (
              <button
                type="button"
                onClick={() => aoEditar({ statusPagamento: 'pendente' })}
                title="Voltar para em aberto (não apaga o valor)"
                className="rounded-[8px] px-2 py-1 text-xs font-medium text-tinta3 hover:bg-white/[0.06] hover:text-tinta"
              >
                Desfazer
              </button>
            ) : (
              <button
                type="button"
                onClick={pagar}
                title={
                  ehPercentual || custo.valorRealizadoCentavos !== null
                    ? 'Marcar como pago'
                    : 'Marcar como pago e preencher com o previsto'
                }
                className="rounded-[8px] border border-linha-forte px-2.5 py-1 text-xs font-semibold text-tinta hover:border-acento-borda hover:text-acento"
              >
                Pagar
              </button>
            )}
            {/* Mouse: mover e lixeira à mão, acendendo no hover. */}
            <span className="contents [@media(hover:none)]:hidden">
              {ordemNoGrupo ? (
                <MoverParaCategoria
                  rotulo={`Mover ${daLinha} para outra categoria`}
                  opcoes={opcoesDeCategoria}
                  aoMover={(categoriaId) => aoEditar({ categoriaId })}
                />
              ) : null}
              <button
                type="button"
                onClick={aoExcluir}
                aria-label={`Excluir ${daLinha}`}
                className="grid size-7 place-items-center rounded-[8px] text-tinta3 hover:bg-critico-suave hover:text-critico"
              >
                <IconeLixeira className="size-4" />
              </button>
            </span>
            {/* Toque: os dois num "⋯" (menu-da-linha-no-toque.tsx). */}
            <span className="hidden [@media(hover:none)]:contents">
              <MenuDaLinhaNoToque
                rotulo={daLinha}
                opcoesDeCategoria={ordemNoGrupo ? opcoesDeCategoria : undefined}
                aoMover={(categoriaId) => aoEditar({ categoriaId })}
                aoExcluir={aoExcluir}
              />
            </span>
          </span>
        ) : null}
      </td>
    </tr>
  )
}

/**
 * A situação da conta em um chip: pago (lima), parcial e em aberto (âmbar),
 * sem valor (neutro) — "Sem valor" é a linha que existe no orçamento mas ainda
 * não tem número, e é a primeira coisa que o produtor quer achar.
 */
function SituacaoDoCusto({ custo }: { custo: CustoVisivel }) {
  if (custo.statusPagamento === 'pago') {
    return (
      <Etiqueta tom="acento" comPonto>
        {ROTULO_STATUS_PAGAMENTO.pago}
      </Etiqueta>
    )
  }
  if (custo.tipoValor === 'fixo' && custo.valorOrcadoCentavos === 0 && custo.valorRealizadoCentavos === null) {
    return (
      <Etiqueta tom="neutro" comPonto>
        Sem valor
      </Etiqueta>
    )
  }
  if ((custo.valorPagoCentavos ?? 0) > 0) {
    return (
      <Etiqueta tom="atencao" comPonto title="Pago em parte; o restante segue em aberto">
        Parcial
      </Etiqueta>
    )
  }
  return (
    <Etiqueta tom="atencao" comPonto>
      {ROTULO_STATUS_PAGAMENTO.pendente}
    </Etiqueta>
  )
}

/**
 * O custo como cartão, no celular.
 *
 * Reusa as MESMAS células da tabela — editar aqui salva pelo mesmo hook, com a
 * mesma atualização otimista. O que muda é só o arranjo: rótulo à esquerda,
 * campo à direita, um por linha, em vez de colunas que não cabem em 390px.
 */
function CartaoDeCusto({
  custo,
  indice,
  total,
  podeEditar,
  opcoesDeCategoria,
  opcoesDePessoa,
  mostrarPessoa,
  comOrcamento,
  receitaBrutaRealizada,
  aoEscolherPessoa,
  aoEditar,
  aoExcluir,
  aoMover,
}: {
  custo: CustoVisivel
  indice: number
  total: number
  podeEditar: boolean
  opcoesDeCategoria: Array<{ valor: string; rotulo: string }>
  opcoesDePessoa: Array<{ valor: string; rotulo: string }>
  mostrarPessoa: boolean
  comOrcamento: boolean
  receitaBrutaRealizada: number
  aoEscolherPessoa: (valor: string | null) => void
  aoEditar: (mudanca: EntradaAtualizarCusto) => void
  aoExcluir: () => void
  aoMover: (direcao: -1 | 1) => void
}) {
  const ehPercentual = custo.tipoValor === 'percentual'
  const daLinha = custo.descricao.trim() || `linha ${indice + 1}`

  return (
    <li className="rounded-[var(--raio-medio)] border border-linha bg-afundado p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={!podeEditar}
          onClick={() =>
            aoEditar({ statusPagamento: custo.statusPagamento === 'pago' ? 'pendente' : 'pago' })
          }
          className="alvo-de-toque disabled:cursor-default"
          title={custo.statusPagamento === 'pago' ? 'Marcar como pendente' : 'Marcar como pago'}
        >
          <Etiqueta tom={custo.statusPagamento === 'pago' ? 'acento' : 'atencao'} comPonto>
            {ROTULO_STATUS_PAGAMENTO[custo.statusPagamento]}
          </Etiqueta>
        </button>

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
            coluna="categoria"
            rotulo={`Categoria de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.categoriaId}
            opcoes={opcoesDeCategoria}
            aoGravar={(valor) => valor && aoEditar({ categoriaId: valor })}
          />
        </CampoDoCartao>

        <CampoDoCartao rotulo="Descrição">
          <CelulaTexto
            linha={indice}
            coluna="descricao"
            rotulo={`Descrição de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.descricao}
            placeholder="Descreva o custo"
            aoGravar={(valor) => valor && aoEditar({ descricao: valor })}
            className="text-right"
          />
        </CampoDoCartao>

        {mostrarPessoa ? (
          <CampoDoCartao rotulo="Pessoa">
            <CelulaSelecao
              linha={indice}
              coluna="pessoa"
              rotulo={`Pessoa de ${daLinha}`}
              desabilitada={!podeEditar}
              valor={custo.pessoaId}
              placeholder="—"
              opcoes={opcoesDePessoa}
              aoGravar={aoEscolherPessoa}
            />
          </CampoDoCartao>
        ) : null}

        <CampoDoCartao rotulo="Tipo">
          <CelulaSelecao
            linha={indice}
            coluna="tipo"
            rotulo={`Tipo de valor de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.tipoValor}
            opcoes={[
              { valor: 'fixo', rotulo: ROTULO_TIPO_VALOR.fixo },
              { valor: 'percentual', rotulo: ROTULO_TIPO_VALOR.percentual },
            ]}
            aoGravar={(valor) => valor && aoEditar({ tipoValor: valor as CustoVisivel['tipoValor'] })}
          />
        </CampoDoCartao>

        <CampoDoCartao
          rotulo={
            ehPercentual ? 'Percentual' : comOrcamento ? ROTULO_CENARIO_CUSTO.orcado : VALOR_UNICO
          }
        >
          {ehPercentual ? (
            <CelulaValor
              linha={indice}
              coluna="orcado"
              rotulo={`${ROTULO_CENARIO_CUSTO.orcado} de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.percentualBps}
              aoGravar={(valor) => aoEditar({ percentual: ((valor ?? 0) / 100).toFixed(2) })}
              className="text-acento"
            />
          ) : (
            <CelulaValor
              linha={indice}
              coluna="orcado"
              rotulo={`${ROTULO_CENARIO_CUSTO.orcado} de ${daLinha}`}
              desabilitada={!podeEditar}
              centavos={custo.valorOrcadoCentavos}
              aoGravar={(valor) => aoEditar({ valorOrcadoCentavos: valor ?? 0 })}
            />
          )}
        </CampoDoCartao>

        {comOrcamento ? (
          <CampoDoCartao rotulo={ROTULO_CENARIO_CUSTO.realizado}>
            {ehPercentual ? (
              <CelulaCalculada
                linha={indice}
                coluna="realizado"
                rotulo={`${ROTULO_CENARIO_CUSTO.realizado} de ${daLinha}`}
                titulo={`${formatarPercentual(custo.percentualBps)} da receita realizada`}
              >
                <Valor centavos={aplicarBps(receitaBrutaRealizada, custo.percentualBps)} semSimbolo />
              </CelulaCalculada>
            ) : (
              <CelulaValor
                linha={indice}
                coluna="realizado"
                rotulo={`${ROTULO_CENARIO_CUSTO.realizado} de ${daLinha}`}
                desabilitada={!podeEditar}
                centavos={custo.valorRealizadoCentavos}
                permiteVazio
                aoGravar={(valor) => aoEditar({ valorRealizadoCentavos: valor })}
              />
            )}
          </CampoDoCartao>
        ) : null}

        <CampoDoCartao rotulo="Vencimento">
          <CelulaData
            linha={indice}
            coluna="vencimento"
            rotulo={`Vencimento de ${daLinha}`}
            desabilitada={!podeEditar}
            valor={custo.dataVencimento}
            aoGravar={(valor) => aoEditar({ dataVencimento: valor })}
          />
        </CampoDoCartao>
      </div>
    </li>
  )
}
