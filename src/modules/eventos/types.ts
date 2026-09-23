import type { ResumoDeCenario } from '@/modules/relatorios/domain/calculos'
import type { StatusEvento } from './schema'

export interface EventoBase {
  id: string
  nome: string
  /** Referência ao cadastro de locais. null = local ainda não definido. */
  localId: string | null
  /** O nome do local, trazido por join. Poupa uma busca só para exibir. */
  localNome: string | null
  /** Slug da paleta de identidade. null = derivado do nome (lib/cores.ts). */
  cor: string | null
  dataInicio: Date
  dataFim: Date
  capacidade: number | null
  status: StatusEvento
  /** Percentual em pontos-base: 10% = 1000. Ver lib/money. */
  percentualImpostoBps: number
  publicoPagante: number | null
  publicoCortesia: number | null
  observacoes: string | null
  /** Foto do cartaz. Pré-estrutura: sempre null até existir armazenamento. */
  capaUrl: string | null
  arquivado: boolean
}

/**
 * Linha da lista de eventos: o evento mais o resultado já calculado pelas
 * funções puras de relatorios/domain.
 */
export interface EventoNaLista extends EventoBase {
  orcado: ResumoDeCenario
  realizado: ResumoDeCenario
  ticketMedioCentavos: number
  /**
   * Bilheteria realizada, em centavos. É a base do ticket médio da linha — e a
   * única forma honesta de calcular o ticket médio de um CONJUNTO de eventos:
   * `Σ bilheteria / Σ pagantes`. Somar ticket médio de cada evento daria outro
   * número, porque `Σ round(x)` não é `round(Σ x)`. Ver DESAFIOS.md 1.3.
   */
  receitaBilheteriaRealizadaCentavos: number
  publicoTotal: number
  /** false = ninguém preencheu realizado ainda. A tela não finge que é zero. */
  temRealizado: boolean
  custosPendentes: number
  custosPendentesCentavos: number
  totalDeCustos: number
  totalDeReceitas: number
}

export interface EventoDetalhado extends EventoNaLista {
  /** Bilheteria prevista e demais receitas: entradas do ponto de equilíbrio. */
  receitaBilheteriaPrevistaCentavos: number
  receitaNaoBilheteriaPrevistaCentavos: number
  somaPercentuaisBps: number
}
