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
  /** O dono limitou esta pessoa a eventos escolhidos. */
  restrito: boolean
  /** Quantos eventos foram liberados para ela (só faz sentido se restrito). */
  eventosLiberados: number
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

/** Um evento na janela de "quais eventos esta pessoa vê". */
export interface EventoParaAcesso {
  id: string
  nome: string
  cor: string | null
  /** Dia civil do início, no fuso da organização: 'AAAA-MM-DD'. */
  dia: string
  status: string
  /** O papel dela no evento; null = não vê. */
  papel: 'editor' | 'leitor' | null
}
