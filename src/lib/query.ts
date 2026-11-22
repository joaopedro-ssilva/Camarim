/**
 * Configuração do TanStack Query.
 *
 * O requisito de desempenho da seção 9 é o que dita estes números:
 *
 *  - `staleTime` de 60s: voltar a uma tela já visitada é instantâneo, com
 *    revalidação silenciosa em segundo plano. Sem isso, cada navegação pisca.
 *  - `refetchOnWindowFocus: false`: o usuário alterna entre a planilha antiga e
 *    o sistema o tempo todo enquanto migra os dados; refetch a cada volta de
 *    foco só produz cintilação.
 *  - `retry: 1`: erro de rede tenta de novo uma vez; erro 4xx não se repete.
 *  - `placeholderData: keepPreviousData` fica por conta de cada consulta que
 *    tem filtro, para a tabela não esvaziar enquanto o filtro novo carrega.
 */
import { QueryClient } from '@tanstack/react-query'
import { ErroDeRequisicao } from './http'

export function criarQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: (tentativa, erro) => {
          if (erro instanceof ErroDeRequisicao && erro.status < 500) return false
          return tentativa < 1
        },
      },
      mutations: {
        retry: false,
      },
    },
  })
}

/**
 * Chaves de cache em um lugar só. Invalidação errada por chave digitada à mão
 * é a causa mais comum de "salvei e a tela não atualizou".
 */
export const chaves = {
  pessoas: (filtro?: string) => ['pessoas', filtro ?? 'todas'] as const,
  categorias: (natureza?: string) => ['categorias', natureza ?? 'todas'] as const,
  canais: () => ['canais'] as const,
  eventos: (filtro?: Record<string, string | undefined>) => ['eventos', filtro ?? {}] as const,
  /** Fora de `eventos`: a raiz é invalidada por tudo, e estes quase nunca mudam. */
  eventosArquivados: () => ['eventos-arquivados'] as const,
  evento: (id: string) => ['evento', id] as const,
  custosDoEvento: (eventoId: string) => ['custos', eventoId] as const,
  /**
   * A fila de pagamento da organizacao inteira. Chave PROPRIA, e nao uma
   * variacao de custosDoEvento: o dado e outro (traz o evento de cada conta) e
   * a tela e outra. Pagar numa das duas invalida a outra -- ver
   * components/contas/usar-pendencias.ts.
   */
  pendencias: () => ['pendencias'] as const,
  receitasDoEvento: (eventoId: string) => ['receitas', eventoId] as const,
  /** A fila "A receber" da organização. */
  aReceber: () => ['a-receber'] as const,
  resumoDoEvento: (eventoId: string) => ['resumo-evento', eventoId] as const,
  recorrentes: () => ['recorrentes'] as const,
  /** Os meses de custo fixo em aberto, na fila de Contas a pagar. */
  contasFixas: () => ['contas-fixas'] as const,
  /** O livro dos custos fixos, no Mensal. Pagar numa tela invalida a outra. */
  pagamentosFixos: () => ['pagamentos-fixos'] as const,
  cronograma: (eventoId: string) => ['cronograma', eventoId] as const,
  /** O cadastro com o saldo. Toda escrita no estoque invalida esta raiz. */
  estoque: () => ['estoque'] as const,
  movimentosDoItem: (itemId: string) => ['estoque', 'movimentos', itemId] as const,
  folhaDoEvento: (eventoId: string) => ['estoque', 'folha', eventoId] as const,
  membros: () => ['membros'] as const,
  eventosDoMembro: (membroId: string) => ['membros', membroId, 'eventos'] as const,
  atividade: (filtro: { usuarioId?: string; eventoId?: string }) =>
    ['atividade', filtro.usuarioId ?? 'todos', filtro.eventoId ?? 'todos'] as const,
} as const
