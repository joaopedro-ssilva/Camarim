import type { TipoCanal } from './schema'

export interface CanalVisivel {
  id: string
  nome: string
  /** Venda traz pagante e cobra taxa; divulgação só divulga. */
  tipo: TipoCanal
  /** Taxa ou comissão sobre o que o canal vende, em bps (8% = 800). */
  taxaBps: number
  /** O @ do perfil, SEM arroba. A tela escreve o arroba. */
  instagram: string | null
  telefone: string | null
  ordem: number
  ativo: boolean
  /** Quantos posts e receitas usam este canal. Bloqueia exclusão. */
  emUso: number
}
