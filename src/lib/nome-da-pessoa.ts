/**
 * O nome que a pessoa usa no sistema — o que aparece na barra lateral, na equipe
 * e no registro de atividade. Uma regra só, usada em três lugares: na tela de
 * Configurações (avisa antes de enviar), e no servidor, no gancho do Better Auth
 * que grava `user.name` no cadastro e na troca (`lib/auth.ts`). O endpoint
 * `/update-user` do Better Auth aceita qualquer string; quem barra é o gancho.
 *
 * Mora em `lib/` porque `lib/auth.ts` precisa dela e a fronteira do ESLint não
 * deixa `lib` importar módulo. Função pura, sem I/O.
 */

/** Cabe na barra lateral cortado, e na equipe inteiro. Nome real raramente passa de 50. */
export const NOME_MAXIMO = 80

export type NomeValidado = { ok: true; nome: string } | { ok: false; erro: string }

/**
 * Espaço nas pontas sai, e espaço repetido no meio vira um só — "Ana  Paula "
 * colado de outro lugar não deve virar dois nomes diferentes na equipe.
 */
export function validarNomeDaPessoa(bruto: string): NomeValidado {
  const nome = bruto.replace(/\s+/g, ' ').trim()
  if (nome.length === 0) return { ok: false, erro: 'digite o seu nome' }
  if (nome.length > NOME_MAXIMO) {
    return { ok: false, erro: `o nome pode ter no máximo ${NOME_MAXIMO} caracteres` }
  }
  return { ok: true, nome }
}
