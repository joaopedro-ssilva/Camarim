import type { AcaoRegistrada } from './schema'

/** Uma linha do registro, como sai do módulo. Sem `Date`: `em` é ISO. */
export interface ItemDeAtividade {
  id: string
  em: string
  /** Mesma transação = mesma ação do usuário (duplicar evento grava dezenas). */
  transacao: number
  usuarioId: string | null
  usuarioNome: string | null
  tabela: string
  acao: AcaoRegistrada
  rotulo: string | null
  eventoId: string | null
  eventoNome: string | null
  antes: Record<string, unknown> | null
  depois: Record<string, unknown> | null
}

export interface PaginaDeAtividade {
  itens: ItemDeAtividade[]
  /** null = não há mais nada para trás. */
  cursor: string | null
  /** Nome atual de categoria, pessoa, local e canal citados por id. */
  nomes: Record<string, string>
}

export interface OpcoesDeFiltro {
  pessoas: Array<{ id: string; nome: string }>
  eventos: Array<{ id: string; nome: string }>
}
