/**
 * Papéis. Os nomes do plugin (`owner`, `admin`, `member`) são o que vai para o
 * banco; dono, gestor e visualizador existem só na tela.
 *
 * A tabela da seção 5 da especificação, em código. Toda verificação de
 * permissão acontece no service — a interface esconde botão por conveniência,
 * não por segurança.
 */

export const PAPEIS = ['owner', 'admin', 'member'] as const
export type Papel = (typeof PAPEIS)[number]

export const ROTULO_PAPEL: Record<Papel, string> = {
  owner: 'Dono',
  admin: 'Gestor',
  member: 'Visualizador',
}

export const DESCRICAO_PAPEL: Record<Papel, string> = {
  owner: 'Faz tudo, incluindo convidar gente e excluir a organização',
  admin: 'Cria e edita eventos, custos, receitas e cadastros',
  member: 'Só visualiza',
}

export type Acao =
  | 'ver'
  | 'editar_dados'
  | 'gerenciar_cadastros'
  | 'gerenciar_membros'
  | 'excluir_organizacao'
  | 'ver_atividade'

const PERMISSOES: Record<Acao, ReadonlyArray<Papel>> = {
  ver: ['owner', 'admin', 'member'],
  editar_dados: ['owner', 'admin'],
  gerenciar_cadastros: ['owner', 'admin'],
  gerenciar_membros: ['owner'],
  excluir_organizacao: ['owner'],
  // Só o dono: o registro mostra o que cada pessoa da equipe fez, e quem
  // responde pela conta é quem confere. Gestor que quiser ver pede ao dono.
  ver_atividade: ['owner'],
}

const FRASE_ACAO: Record<Acao, string> = {
  ver: 'ver estes dados',
  editar_dados: 'criar ou editar dados do evento',
  gerenciar_cadastros: 'mexer nos cadastros da organização',
  gerenciar_membros: 'convidar ou remover membros',
  excluir_organizacao: 'excluir a organização',
  ver_atividade: 'ver o registro de atividade',
}

export function podeExecutar(papel: Papel, acao: Acao): boolean {
  return PERMISSOES[acao].includes(papel)
}

export function fraseDaAcao(acao: Acao): string {
  return FRASE_ACAO[acao]
}

export function ehPapelValido(valor: string): valor is Papel {
  return (PAPEIS as ReadonlyArray<string>).includes(valor)
}
