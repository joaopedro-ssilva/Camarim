'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Entrada } from '@/components/ui/campo'
import { useAvisos } from '@/components/ui/avisos'
import { ReguaDeCor } from '@/components/ui/identidade'
import { FiltroSimples } from '@/components/ui/selecao'
import { atualizar, buscar, criar, mensagemDoErro, remover } from '@/lib/http'
import { centavosDeTexto, formatarValor, somarLista } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'

/**
 * Vendas externas do evento.
 *
 * ## O que é
 *
 * Venda feita FORA de plataforma de ingresso: pix, direct, WhatsApp. Camarote,
 * pacote de aniversário, combo adiantado. O produtor precisa registrar quem
 * comprou, o quê, quanto, e — o pedido explícito — **anotar contexto**: a lista
 * de quem vai no camarote, o combinado que foi feito.
 *
 * ## Por que isto NÃO é uma tabela nova
 *
 * Venda externa é receita. Numa tabela separada, ela teria de ser somada à
 * receita do evento em seis lugares (cartões do evento, comparativo, Início,
 * exportação CSV, ponto de equilíbrio e apuração mensal), e esquecer um significa
 * dinheiro que não aparece — ou que aparece duas vezes. São duas colunas em
 * `receita_evento` (`comprador` e `observacoes`), e o dinheiro entra em todas as
 * contas sem uma linha de cálculo nova.
 *
 * A diferença entre esta aba e a aba Receitas é de FORMA, não de dado: lá é
 * grade densa, uma linha por lançamento, boa para fechar números; aqui é cartão
 * com espaço para texto longo, bom para registrar uma venda com história. O
 * mesmo registro aparece nas duas.
 *
 * ## O que conta como venda externa, e como eu errei isso primeiro
 *
 * A primeira versão filtrava por CATEGORIA, com padrão na primeira que não era
 * bilheteria. O resultado apareceu na primeira captura: caiu em "Bar", e
 * "consumo de bar — R$ 50.440" surgiu listado como venda externa. Não é: é
 * receita agregada do bar da festa.
 *
 * O que separa uma venda externa não é a categoria, é **ter dono**. Camarote
 * vendido no direct tem comprador e tem anotação; consumo de bar não tem nem
 * um nem outro. Então a aba mostra as receitas com `comprador` ou
 * `observacoes` preenchidos — e isso se define sozinho, sem mais um booleano
 * por categoria e sem adivinhar pelo nome.
 *
 * Linha recém-criada nasce com os dois vazios, então ela não passaria no
 * próprio filtro e desapareceria no instante em que fosse criada.
 * `recemCriadas` a mantém visível até ganhar conteúdo.
 */
export function VendasDoEvento({
  eventoId,
  inicial,
  categorias,
  podeEditar,
}: {
  eventoId: string
  inicial: ReceitaVisivel[]
  categorias: CategoriaVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const chave = chaves.receitasDoEvento(eventoId)

  /*
   * A MESMA chave de cache da grade de receitas.
   *
   * Não é economia de request: é o que faz uma venda registrada aqui aparecer na
   * aba Receitas no mesmo quadro, sem recarregar. Duas chaves diferentes para o
   * mesmo recurso produziriam duas verdades na mesma tela — o bug clássico de
   * "salvei e a outra aba não sabe".
   */
  const { data: receitas = inicial } = useQuery({
    queryKey: chave,
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${eventoId}`),
    initialData: inicial,
  })

/** As categorias em que uma venda externa pode entrar: tudo que não é bilheteria. */
  const candidatas = useMemo(
    () => categorias.filter((categoria) => !categoria.ehBilheteria),
    [categorias],
  )

  /** Em qual categoria a PRÓXIMA venda entra. Não é filtro de leitura. */
  const [categoriaNova, setCategoriaNova] = useState<string>(() => candidatas[0]?.id ?? '')

  /*
   * Ids criados nesta sessão, para a linha nova não sumir antes de ser
   * preenchida. É estado de interface e não precisa sobreviver a recarga: depois
   * de recarregar, uma linha sem comprador e sem anotação de fato não é uma
   * venda registrada — é uma linha de receita, e ela está na aba Receitas.
   */
  const [recemCriadas, setRecemCriadas] = useState<Set<string>>(() => new Set())

  const vendas = useMemo(
    () =>
      receitas.filter(
        (receita) =>
          receita.comprador !== null ||
          receita.observacoes !== null ||
          recemCriadas.has(receita.id),
      ),
    [receitas, recemCriadas],
  )

  const total = useMemo(
    () =>
      somarLista(
        vendas.map((venda) => venda.valorRealizadoCentavos ?? venda.valorPrevistoCentavos),
      ),
    [vendas],
  )

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chave })
    // A tela do evento recalcula os cartões a partir desta lista, então o mesmo
    // invalidate já move receita, resultado e margem.
  }

  const adicionar = useMutation({
    mutationFn: () =>
      criar<ReceitaVisivel>('/api/receitas', {
        eventoId,
        categoriaId: categoriaNova,
        descricao: 'nova venda',
        valorPrevistoCentavos: 0,
      }),
    onSuccess: (criada) => {
      setRecemCriadas((atuais) => new Set(atuais).add(criada.id))
      invalidar()
    },
    onError: (erro) => avisos.falhou('não consegui adicionar', mensagemDoErro(erro)),
  })

  const editar = useMutation({
    mutationFn: ({ id, mudanca }: { id: string; mudanca: Record<string, unknown> }) =>
      atualizar<ReceitaVisivel>(`/api/receitas/${id}`, mudanca),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui salvar', mensagemDoErro(erro)),
  })

  const excluir = useMutation({
    mutationFn: (id: string) => remover(`/api/receitas/${id}`),
    onSuccess: invalidar,
    onError: (erro) => avisos.falhou('não consegui excluir', mensagemDoErro(erro)),
  })

  if (candidatas.length === 0) {
    return (
      <Vazio
        titulo="Nenhuma categoria para venda"
        descricao="Venda externa entra numa categoria de receita que não seja bilheteria — camarote, aniversário, patrocínio. Cadastre uma em Categorias."
      />
    )
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-linha px-3 py-2.5 sm:px-4">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-tinta2">
            {plural(vendas.length, 'venda registrada', 'vendas registradas')}
          </span>
          {/*
            O seletor diz onde a PRÓXIMA venda entra — não filtra a lista. Rótulo
            explícito porque um seletor ao lado de uma lista é lido como filtro
            por padrão, e aqui ele não é.
          */}
          {podeEditar ? (
            <span className="flex items-center gap-1.5 text-xs text-tinta3">
              nova em
              <FiltroSimples
                rotulo="Categoria da próxima venda"
                valor={categoriaNova}
                aoMudar={setCategoriaNova}
                opcoes={candidatas.map((categoria) => ({
                  valor: categoria.id,
                  rotulo: categoria.nome,
                }))}
              />
            </span>
          ) : null}
        </span>

        <span className="flex items-baseline gap-2">
          <span className="text-xs text-tinta3">Total</span>
          <Valor centavos={total} destacado className="text-md" />
        </span>
      </div>

      {/*
        O aviso de que isto não é um caderno à parte.

        Sem ele, a aba parece um bloco de anotações e o produtor fica na dúvida
        se precisa lançar a venda "de novo" em Receitas — que é exatamente o
        digitar duas vezes que o produto existe para evitar. Uma linha, em voz
        baixa, logo abaixo do total: é informação de contexto, não alerta.
      */}
      <p className="border-b border-linha px-3 py-1.5 text-2xs text-tinta3 sm:px-4">
        Toda venda registrada aqui entra automaticamente na receita do evento —
        não precisa lançar de novo na aba Receitas.
      </p>

      {vendas.length === 0 ? (
        <Vazio
          titulo="Nenhuma venda registrada"
          descricao="Registre aqui o que foi vendido por fora: camarote fechado no direct, pacote de aniversário adiantado no pix. O valor entra na receita do evento."
          acao={
            podeEditar ? (
              <Botao variante="primario" onClick={() => adicionar.mutate()}>
                Registrar venda
              </Botao>
            ) : null
          }
        />
      ) : (
        <ul className="flex flex-col gap-2 p-2 sm:p-3">
          {vendas.map((venda) => (
            <CartaoDeVenda
              key={venda.id}
              venda={venda}
              podeEditar={podeEditar}
              aoEditar={(mudanca) => editar.mutate({ id: venda.id, mudanca })}
              aoExcluir={() => excluir.mutate(venda.id)}
            />
          ))}
        </ul>
      )}

      {podeEditar && vendas.length > 0 ? (
        <div className="border-t border-linha px-2 py-2 sm:px-3">
          <Botao variante="fantasma" tamanho="sm" onClick={() => adicionar.mutate()}>
            + Registrar venda
          </Botao>
        </div>
      ) : null}
    </div>
  )
}

/**
 * Um cartão por venda.
 *
 * Cartão e não linha de tabela: o campo de observação é o motivo desta aba
 * existir, e texto de três linhas não cabe numa célula de grade densa sem
 * esticar a linha inteira e quebrar o alinhamento das outras.
 *
 * Todos os campos gravam ao SAIR do campo, nunca a cada tecla — digitar uma
 * lista de dez nomes disparia dezenas de PATCH.
 */
function CartaoDeVenda({
  venda,
  podeEditar,
  aoEditar,
  aoExcluir,
}: {
  venda: ReceitaVisivel
  podeEditar: boolean
  aoEditar: (mudanca: Record<string, unknown>) => void
  aoExcluir: () => void
}) {
  /*
   * O valor que vale: recebido, se houver; esperado, senão.
   *
   * Venda externa quase sempre já entrou (foi paga no pix antes da festa), então
   * o campo de dinheiro do cartão grava o REALIZADO. Deixar só o previsto aqui
   * obrigaria a abrir a aba Receitas para confirmar cada venda — exatamente o
   * "digitar duas vezes" que o produto existe para evitar.
   */
  const valor = venda.valorRealizadoCentavos ?? venda.valorPrevistoCentavos

  return (
    <li className="flex gap-2.5 rounded-[var(--raio-grande)] border border-linha bg-elevado p-3">
      <ReguaDeCor
        nome={venda.categoriaNome}
        cor={venda.categoriaCor}
        className="self-stretch"
      />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-2xs text-tinta3">O que foi vendido</span>
            <Entrada
              key={`d-${venda.id}-${venda.descricao}`}
              defaultValue={venda.descricao}
              disabled={!podeEditar}
              placeholder="Camarote 4 pessoas"
              onBlur={(evento) => {
                const novo = evento.target.value.trim()
                if (novo && novo !== venda.descricao) aoEditar({ descricao: novo })
              }}
              className="h-8 text-sm"
            />
          </label>

          <label className="flex w-full flex-col gap-1 sm:w-48">
            <span className="text-2xs text-tinta3">Quem comprou</span>
            <Entrada
              key={`c-${venda.id}-${venda.comprador ?? ''}`}
              defaultValue={venda.comprador ?? ''}
              disabled={!podeEditar}
              placeholder="Ana Prado"
              onBlur={(evento) => {
                const novo = evento.target.value.trim()
                if (novo !== (venda.comprador ?? '')) aoEditar({ comprador: novo || null })
              }}
              className="h-8 text-sm"
            />
          </label>

          <label className="flex w-full flex-col gap-1 sm:w-36">
            <span className="text-2xs text-tinta3">Valor</span>
            <Entrada
              key={`v-${venda.id}-${valor}`}
              defaultValue={valor === 0 ? '' : formatarValor(valor)}
              disabled={!podeEditar}
              inputMode="decimal"
              placeholder="0,00"
              onBlur={(evento) => {
                const centavos = centavosDeTexto(evento.target.value)
                if (centavos !== null && centavos !== valor) {
                  // Grava nos DOIS: a venda já entrou, então esperado e recebido
                  // são o mesmo número, e a linha não aparece como pendente na
                  // grade de receitas.
                  aoEditar({
                    valorPrevistoCentavos: centavos,
                    valorRealizadoCentavos: centavos,
                  })
                }
              }}
              className={cn('num h-8 text-right text-sm')}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-2xs text-tinta3">
            Observação — lista de nomes, combinado, o que precisar lembrar
          </span>
          <textarea
            key={`o-${venda.id}-${venda.observacoes ?? ''}`}
            defaultValue={venda.observacoes ?? ''}
            disabled={!podeEditar}
            rows={2}
            placeholder="Lista do camarote: Ana, Léo, +2. Levou combo junto, adiantado no pix."
            onBlur={(evento) => {
              const novo = evento.target.value.trim()
              if (novo !== (venda.observacoes ?? '')) aoEditar({ observacoes: novo || null })
            }}
            className={cn(
              'w-full resize-y rounded-[var(--raio)] border border-linha bg-fundo px-2.5 py-1.5',
              'text-sm text-tinta outline-none placeholder:text-tinta3/60',
              'focus:border-acento disabled:opacity-60',
            )}
          />
        </label>
      </div>

      {podeEditar ? (
        <button
          type="button"
          onClick={aoExcluir}
          aria-label={`Excluir a venda ${venda.descricao}`}
          className="alvo-de-toque self-start px-1 text-tinta3 hover:text-negativo"
        >
          ×
        </button>
      ) : null}
    </li>
  )
}
