'use client'

import { useQuery } from '@tanstack/react-query'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type ReactNode } from 'react'
import { CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Botao } from '@/components/ui/botao'
import { Etiqueta, Percentual, RotuloMetrica, Valor } from '@/components/ui/basicos'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { Abas } from '@/components/ui/abas'
import { GradeDeCustos } from '@/components/grades/grade-de-custos'
import { GradeDeReceitas } from '@/components/grades/grade-de-receitas'
import { CronogramaDoEvento } from '@/components/cronograma/cronograma-do-evento'
import { ContasAPagar } from './contas-a-pagar'
import { PontoDeEquilibrio } from './ponto-de-equilibrio'
import { VendasDoEvento } from './vendas-do-evento'
import { FormularioDeEvento } from './formulario-de-evento'
import { buscar } from '@/lib/http'
import { chaves } from '@/lib/query'
import { formatarIntervaloEvento } from '@/lib/dates'
import { cn } from '@/lib/ui'
import { ocupacaoEmBps, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import { ROTULO_CENARIO_CUSTO } from '@/modules/custos/schema'
import { ROTULO_CENARIO_RECEITA } from '@/modules/receitas/schema'
import type { EventoDetalhado } from '@/modules/eventos/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { CustoVisivel } from '@/modules/custos/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import type { PessoaParaSelecao } from '@/modules/pessoas/types'
import type { CanalVisivel } from '@/modules/canais/types'
import type { CronogramaDoEvento as Cronograma } from '@/modules/cronograma/types'
import {
  calcularCenario,
  ROTULO_CENARIO_MARGEM,
  ROTULO_CENARIO_RESULTADO,
  type LinhaDeCusto,
  type LinhaDeReceita,
} from '@/modules/relatorios/domain/calculos'

/**
 * Visão do evento.
 *
 * As abas são ESTADO LOCAL, não rota (seções 8 e 9). Trocar de aba não navega,
 * não mexe na URL e não busca nada: custos e receitas já vieram no carregamento
 * inicial da rota.
 *
 * Os cards no topo recalculam no cliente a partir das mesmas listas que as
 * grades editam. Editar uma célula de custo move o card de resultado no mesmo
 * quadro — sem ida ao servidor, sem revalidatePath.
 */
export function VisaoDoEvento({
  evento,
  custosIniciais,
  receitasIniciais,
  categoriasDeCusto,
  categoriasDeReceita,
  pessoas,
  timezone,
  podeEditar,
  referenciaDeTicket,
  cronograma,
  canais,
}: {
  evento: EventoDetalhado
  custosIniciais: CustoVisivel[]
  receitasIniciais: ReceitaVisivel[]
  categoriasDeCusto: CategoriaVisivel[]
  categoriasDeReceita: CategoriaVisivel[]
  pessoas: PessoaParaSelecao[]
  timezone: string
  podeEditar: boolean
  referenciaDeTicket: { centavos: number; eventoNome: string } | null
  cronograma: Cronograma
  canais: CanalVisivel[]
}) {
  const [abaAtiva, setAbaAtiva] = useState('custos')
  const [editando, setEditando] = useState(false)
  const router = useRouter()

  // As mesmas chaves que as grades usam: o TanStack Query desduplica, então
  // não há busca extra — só uma segunda inscrição no mesmo cache.
  const { data: custos = custosIniciais } = useQuery({
    queryKey: chaves.custosDoEvento(evento.id),
    queryFn: () => buscar<CustoVisivel[]>(`/api/custos?eventoId=${evento.id}`),
    initialData: custosIniciais,
  })

  const { data: receitas = receitasIniciais } = useQuery({
    queryKey: chaves.receitasDoEvento(evento.id),
    queryFn: () => buscar<ReceitaVisivel[]>(`/api/receitas?eventoId=${evento.id}`),
    initialData: receitasIniciais,
  })

  const resultado = useMemo(() => {
    const linhasDeCusto: LinhaDeCusto[] = custos.map((custo) => ({
      tipoValor: custo.tipoValor,
      valorOrcadoCentavos: custo.valorOrcadoCentavos,
      percentualBps: custo.percentualBps,
      valorRealizadoCentavos: custo.valorRealizadoCentavos,
    }))
    const linhasDeReceita: LinhaDeReceita[] = receitas.map((receita) => ({
      ehBilheteria: receita.ehBilheteria,
      valorPrevistoCentavos: receita.valorPrevistoCentavos,
      valorRealizadoCentavos: receita.valorRealizadoCentavos,
    }))

    const impostoBps = evento.percentualImpostoBps

    return {
      orcado: calcularCenario(linhasDeCusto, linhasDeReceita, impostoBps, 'orcado'),
      realizado: calcularCenario(linhasDeCusto, linhasDeReceita, impostoBps, 'realizado'),
      temRealizado:
        receitas.some((receita) => receita.valorRealizadoCentavos !== null) ||
        custos.some(
          (custo) => custo.tipoValor === 'fixo' && custo.valorRealizadoCentavos !== null,
        ),
    }
  }, [custos, receitas, evento.percentualImpostoBps])

  const ocupacao = ocupacaoEmBps(evento.publicoTotal, evento.capacidade)
  const pendentes = custos.filter((custo) => custo.statusPagamento === 'pendente').length

  return (
    <div className="mx-auto w-full max-w-rota">
      <CabecalhoDePagina
        voltar={
          <Link
            href="/eventos"
            className={cn(
              'mb-1 inline-flex items-center gap-1 text-xs text-tinta3',
              'transition-colors duration-[var(--dur-1)] hover:text-tinta2',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foco',
            )}
          >
            <span aria-hidden>←</span> Eventos
          </Link>
        }
        titulo={
          <span className="flex flex-wrap items-center gap-2.5">
            <EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="grande" />
            {evento.nome}
            <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
              {ROTULO_STATUS[evento.status]}
            </Etiqueta>
          </span>
        }
        acoes={
          <>
            {/*
              Editar mora AQUI, e não na linha da lista, porque é aqui que se
              percebe que algo está errado: o nome, a data ou a cor aparecem no
              cabeçalho, e a correção fica a um clique do erro. Na lista o clique
              natural da linha é abrir o evento, não abrir um formulário.
            */}
            {podeEditar ? (
              <Botao variante="secundario" onClick={() => setEditando(true)}>
                Editar
              </Botao>
            ) : null}
            {/*
             * Link comum, não botão com fetch: o navegador baixa o arquivo
             * sozinho e a sessão vai no cookie. Um fetch teria de montar Blob e
             * URL.createObjectURL para reproduzir exatamente isto.
             */}
            <Botao variante="secundario" comoFilho>
              <a href={`/api/eventos/${evento.id}/exportar`} download>
                Exportar CSV
              </a>
            </Botao>
          </>
        }
        apoio={
          <span className="num">
            {formatarIntervaloEvento(evento.dataInicio, evento.dataFim, timezone)}
            {evento.local ? <span className="ml-2">· {evento.local}</span> : null}
            {evento.percentualImpostoBps > 0 ? (
              <span className="ml-2">
                · Imposto <Percentual bps={evento.percentualImpostoBps} />
              </span>
            ) : null}
          </span>
        }
      />

      {/*
       * Os quatro números do evento, num painel só.
       *
       * Cada cartão confronta orçado e realizado lado a lado, como a seção 8
       * pede — a distância entre os dois é a informação que sustenta o produto.
       * Eles ficam num contêiner de moldura única e não em quatro caixas soltas:
       * são faces do mesmo fato, não quatro destinos de navegação.
       */}
      <section className="px-4 pt-5 sm:px-6">
        <div className="grid grid-cols-1 divide-y divide-[var(--linha)] overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          <CartaoDeMetrica
            rotulo="Receita"
            cenario={ROTULO_CENARIO_RECEITA}
            orcado={resultado.orcado.receitaBruta}
            realizado={resultado.realizado.receitaBruta}
            temRealizado={resultado.temRealizado}
          />
          <CartaoDeMetrica
            rotulo="Custo"
            cenario={ROTULO_CENARIO_CUSTO}
            orcado={resultado.orcado.custoTotal}
            realizado={resultado.realizado.custoTotal}
            temRealizado={resultado.temRealizado}
          />
          <CartaoDeMetrica
            rotulo="Resultado"
            cenario={ROTULO_CENARIO_RESULTADO}
            orcado={resultado.orcado.resultado}
            realizado={resultado.realizado.resultado}
            temRealizado={resultado.temRealizado}
            lucro
            destacado
          />
          <CartaoDeMargem
            orcadoBps={resultado.orcado.margemBps}
            realizadoBps={resultado.realizado.margemBps}
            temReceitaOrcada={resultado.orcado.receitaLiquida !== 0}
            temReceitaRealizada={resultado.realizado.receitaLiquida !== 0}
            temRealizado={resultado.temRealizado}
          />
        </div>

        {evento.publicoTotal > 0 || evento.ticketMedioCentavos > 0 ? (
          <dl className="mt-3 flex flex-wrap items-baseline gap-x-7 gap-y-1.5 px-1 text-sm">
            <Publico rotulo="Pagantes">{evento.publicoPagante ?? '—'}</Publico>
            <Publico rotulo="Cortesias">{evento.publicoCortesia ?? '—'}</Publico>
            <Publico rotulo="Ticket médio">
              <Valor centavos={evento.ticketMedioCentavos} className="text-sm" />
            </Publico>
            {ocupacao !== null ? (
              <Publico rotulo="Ocupação">
                <Percentual bps={ocupacao} />
              </Publico>
            ) : null}
          </dl>
        ) : null}
      </section>

      {/*
       * As abas ficam na mesma calha lateral dos cartões acima.
       *
       * Sem moldura em volta da grade, de propósito: a grade É o conteúdo, e
       * um cartão arredondado ao redor de uma tabela densa e editável só
       * adiciona uma borda para o olho atravessar. Não uso `overflow-hidden`
       * aqui por um motivo concreto — ele criaria um contexto de rolagem e
       * mataria o `position: sticky` do cabeçalho da grade, que é o que segura
       * os nomes das colunas numa lista longa de custos.
       */}
      <Abas
        className="mt-6 px-4 sm:px-6"
        ativa={abaAtiva}
        aoMudar={setAbaAtiva}
        abas={[
          {
            valor: 'custos',
            rotulo: 'Custos',
            contagem: custos.length,
            conteudo: (
              <GradeDeCustos
                eventoId={evento.id}
                inicial={custosIniciais}
                categorias={categoriasDeCusto}
                pessoas={pessoas}
                receitaBrutaOrcada={resultado.orcado.receitaBruta}
                receitaBrutaRealizada={resultado.realizado.receitaBruta}
                podeEditar={podeEditar}
              />
            ),
          },
          {
            valor: 'receitas',
            rotulo: 'Receitas',
            contagem: receitas.length,
            conteudo: (
              <GradeDeReceitas
                eventoId={evento.id}
                inicial={receitasIniciais}
                categorias={categoriasDeReceita}
                podeEditar={podeEditar}
              />
            ),
          },
          {
            valor: 'contas',
            rotulo: 'Contas a pagar',
            contagem: pendentes,
            conteudo: (
              <ContasAPagar
                eventoId={evento.id}
                inicial={custosIniciais}
                receitaBrutaRealizada={resultado.realizado.receitaBruta}
                receitaBrutaOrcada={resultado.orcado.receitaBruta}
                timezone={timezone}
                podeEditar={podeEditar}
              />
            ),
          },
          {
            /*
             * A ordem das abas segue o FLUXO de trabalho, não a estrutura do
             * dado: primeiro o que se gasta e o que se espera receber, depois o
             * que já entrou por fora, depois o que falta pagar.
             *
             * Vendas externas fica entre Contas a pagar e Cronograma porque é
             * registro de dinheiro que já entrou — vizinho do dinheiro que sai,
             * longe do planejamento de post, que é outro assunto.
             */
            valor: 'vendas',
            rotulo: 'Vendas externas',
            conteudo: (
              <VendasDoEvento
                eventoId={evento.id}
                inicial={receitasIniciais}
                categorias={categoriasDeReceita}
                podeEditar={podeEditar}
              />
            ),
          },
          {
            valor: 'cronograma',
            rotulo: 'Cronograma',
            contagem: cronograma.posts.length,
            conteudo: (
              <CronogramaDoEvento
                eventoId={evento.id}
                dataDoEvento={evento.dataInicio}
                inicial={cronograma}
                canais={canais}
                timezone={timezone}
                podeEditar={podeEditar}
              />
            ),
          },
          {
            valor: 'equilibrio',
            rotulo: 'Ponto de equilíbrio',
            conteudo: (
              <PontoDeEquilibrio
                custos={custos}
                receitas={receitas}
                impostoBps={evento.percentualImpostoBps}
                capacidade={evento.capacidade}
                referencia={referenciaDeTicket}
              />
            ),
          },
        ]}
      />

      {/*
        O formulário só monta quando abre.

        Montar sempre custaria a árvore inteira do modal em toda visita à tela do
        evento, que é exatamente o peso que a dívida de abas (DESAFIOS.md 1.17)
        existe para evitar.
      */}
      {editando ? (
        <FormularioDeEvento
          aberto
          modo="editar"
          origem={evento}
          timezone={timezone}
          aoFechar={() => setEditando(false)}
          aoSalvar={() => {
            setEditando(false)
            /*
             * `router.refresh()` e não `revalidatePath`: o cabeçalho desta tela
             * (nome, data, cor, imposto) vem do Server Component como prop, não
             * do cache do TanStack Query, então invalidar query não o atualiza.
             *
             * Isto NÃO contraria a regra nº 8. O que ela proíbe é revalidar
             * depois de editar uma CÉLULA — ali a grade é o cache e revalidar
             * jogaria fora a atualização otimista. Aqui a entidade inteira mudou
             * e a fonte é o servidor.
             */
            router.refresh()
          }}
        />
      ) : null}
    </div>
  )
}

/**
 * Card de métrica: orçado e realizado lado a lado (seção 8).
 *
 * Enquanto ninguém preencheu realizado, o lado direito fica em travessão, não
 * em zero — "não apurado" e "apurou e deu zero" são coisas diferentes.
 */
function CartaoDeMetrica({
  rotulo,
  orcado,
  cenario,
  lucro = false,
  realizado,
  temRealizado,
  destacado = false,
}: {
  rotulo: string
  orcado: number
  realizado: number
  temRealizado: boolean
  /**
   * Como ESTE cartão chama os dois cenários.
   *
   * Vem de fora porque o par certo depende do que se está medindo: receita se
   * espera e se recebe, custo se prevê e se paga, resultado é previsto e real.
   * Um par único para os quatro cartões foi justamente o que produziu a
   * pergunta "o que seria orçado e o que seria realizado?" — a palavra não
   * dizia nada sobre a coisa.
   */
  cenario: { readonly orcado: string; readonly realizado: string }
  /** Verde no positivo. Só em resultado: receita e custo continuam neutros. */
  lucro?: boolean
  destacado?: boolean
}) {
  return (
    <div className="px-4 py-3 lg:border-l lg:border-linha lg:first:border-l-0">
      <RotuloMetrica>{rotulo}</RotuloMetrica>
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-2xs text-tinta3">{cenario.orcado}</span>
          <Valor centavos={orcado} lucro={lucro} className={cn('text-md', destacado && 'font-semibold')} />
        </span>
        <span className="flex flex-col text-right">
          <span className="text-2xs text-tinta3">{cenario.realizado}</span>
          <Valor
            lucro={lucro}
            centavos={temRealizado ? realizado : null}
            className={cn('text-md', destacado && 'font-semibold')}
          />
        </span>
      </div>
    </div>
  )
}

/**
 * Métrica de público, na linha abaixo dos cartões.
 *
 * Fica fora do painel de propósito: pagantes e ticket são fato apurado do
 * evento, não confronto entre orçado e realizado. Misturar os dois formatos no
 * mesmo contêiner faria o olho procurar duas colunas onde só existe uma.
 */
function Publico({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <dt className="text-xs text-tinta3">{rotulo}</dt>
      <dd className="num text-tinta2">{children}</dd>
    </div>
  )
}

function CartaoDeMargem({
  orcadoBps,
  realizadoBps,
  temReceitaOrcada,
  temReceitaRealizada,
  temRealizado,
}: {
  orcadoBps: number
  realizadoBps: number
  temReceitaOrcada: boolean
  temReceitaRealizada: boolean
  temRealizado: boolean
}) {
  return (
    <div className="px-4 py-3 lg:border-l lg:border-linha">
      <RotuloMetrica>Margem</RotuloMetrica>
      <div className="mt-1.5 flex items-baseline justify-between gap-2">
        <span className="flex flex-col">
          <span className="text-2xs text-tinta3">{ROTULO_CENARIO_MARGEM.orcado}</span>
          <span className="text-md">
            {temReceitaOrcada ? (
              <Percentual bps={orcadoBps} />
            ) : (
              <span className="num text-tinta3">—</span>
            )}
          </span>
        </span>
        <span className="flex flex-col text-right">
          <span className="text-2xs text-tinta3">{ROTULO_CENARIO_MARGEM.realizado}</span>
          <span className="text-md">
            {temRealizado && temReceitaRealizada ? (
              <Percentual bps={realizadoBps} />
            ) : (
              <span className="num text-tinta3">—</span>
            )}
          </span>
        </span>
      </div>
    </div>
  )
}
