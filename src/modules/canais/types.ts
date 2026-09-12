export interface CanalVisivel {
  id: string
  nome: string
  ordem: number
  ativo: boolean
  /** Quantos posts planejados usam este canal. Bloqueia exclusão. */
  emUso: number
}
