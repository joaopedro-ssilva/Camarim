export interface CanalVisivel {
  id: string
  nome: string
  /** O @ do perfil, SEM arroba. A tela escreve o arroba. */
  instagram: string | null
  telefone: string | null
  ordem: number
  ativo: boolean
  /** Quantos posts planejados usam este canal. Bloqueia exclusão. */
  emUso: number
}
