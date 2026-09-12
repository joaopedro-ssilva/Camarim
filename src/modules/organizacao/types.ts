/**
 * O que sai do módulo de organização.
 *
 * `desde` e `expiraEm` são `Date`, então este módulo TEM `wire.ts`: pela rota
 * eles atravessam o JSON como string, e o componente não pode ver os dois
 * formatos. Ver lib/wire.ts e DESAFIOS.md 1.5.
 */
export interface MembroVisivel {
  id: string
  usuarioId: string
  nome: string
  email: string
  papel: string
  desde: Date
}

export interface ConviteVisivel {
  id: string
  email: string
  /** O Better Auth permite convite sem papel; a tela trata null como membro. */
  papel: string | null
  status: string
  expiraEm: Date
}

export interface EquipeVisivel {
  membros: MembroVisivel[]
  convites: ConviteVisivel[]
}
