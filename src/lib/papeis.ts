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
  | 'editar_evento'
  | 'editar_dados'
  | 'excluir_evento'
  | 'gerenciar_cadastros'
  | 'gerenciar_membros'
  | 'excluir_organizacao'
  | 'exportar_organizacao'
  | 'ver_atividade'

const PERMISSOES: Record<Acao, ReadonlyArray<Papel>> = {
  ver: ['owner', 'admin', 'member'],
  // Lançar e mudar custo, receita e divulgação DENTRO de um evento.
  editar_evento: ['owner', 'admin'],
  // O que é da produtora inteira: criar, duplicar e arquivar evento, custo fixo.
  editar_dados: ['owner', 'admin'],
  // Só o dono: arquivar se desfaz, e excluir apaga o histórico financeiro da festa.
  excluir_evento: ['owner'],
  gerenciar_cadastros: ['owner', 'admin'],
  gerenciar_membros: ['owner'],
  excluir_organizacao: ['owner'],
  // Só o dono: é a portabilidade da produtora (LGPD, art. 18, V), e o arquivo leva
  // tudo de uma vez — inclusive os contatos e as chaves Pix de todas as pessoas.
  exportar_organizacao: ['owner'],
  // Só o dono: o registro mostra o que cada pessoa da equipe fez, e quem
  // responde pela conta é quem confere. Gestor que quiser ver pede ao dono.
  ver_atividade: ['owner'],
}

const FRASE_ACAO: Record<Acao, string> = {
  ver: 'ver estes dados',
  editar_evento: 'editar este evento',
  editar_dados: 'criar ou editar dados do evento',
  excluir_evento: 'excluir um evento de vez',
  gerenciar_cadastros: 'mexer nos cadastros da organização',
  gerenciar_membros: 'convidar ou remover membros',
  excluir_organizacao: 'excluir a organização',
  exportar_organizacao: 'exportar os dados da organização',
  ver_atividade: 'ver o registro de atividade',
}

/**
 * Membro RESTRITO: o dono escolheu os eventos que ele vê (src/db/sql/acesso.sql).
 * Aqui ele pode editar evento — mas só onde o dono o fez editor, e quem confere
 * isso evento a evento é o banco. Fora dos eventos, nada além de ver.
 */
const DO_RESTRITO: Record<Acao, boolean> = {
  ver: true,
  editar_evento: true,
  editar_dados: false,
  excluir_evento: false,
  gerenciar_cadastros: false,
  gerenciar_membros: false,
  excluir_organizacao: false,
  exportar_organizacao: false,
  ver_atividade: false,
}

/** Quem age: o papel na organização e se o dono o limitou a eventos escolhidos. */
export interface QuemAge {
  papel: Papel
  restrito: boolean
}

/** O nome do acesso na tela: o papel, ou "Por evento" para quem o dono restringiu. */
export function rotuloDoAcesso(quem: QuemAge): string {
  return quem.restrito ? 'Por evento' : ROTULO_PAPEL[quem.papel]
}

export function descricaoDoAcesso(quem: QuemAge): string {
  return quem.restrito ? 'Vê só os eventos que o dono liberou' : DESCRICAO_PAPEL[quem.papel]
}

export function podeExecutar(quem: QuemAge, acao: Acao): boolean {
  return quem.restrito ? DO_RESTRITO[acao] : PERMISSOES[acao].includes(quem.papel)
}

export function fraseDaAcao(acao: Acao): string {
  return FRASE_ACAO[acao]
}

export function ehPapelValido(valor: string): valor is Papel {
  return (PAPEIS as ReadonlyArray<string>).includes(valor)
}
