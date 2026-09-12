/**
 * O nome do produto, num lugar só.
 *
 * `Camarim` é CODINOME (cabeçalho da especificação, e seção 1 do CLAUDE.md): a
 * troca precisa continuar sendo um find and replace indolor. Estava espalhado em
 * literal por `<title>`, tela de entrada e e-mail; a marca na barra lateral seria
 * a quinta cópia. Agora quem renomeia o produto edita esta linha.
 *
 * Mora em `lib/`, e não junto do componente da marca, pelo mesmo motivo que
 * `CHAVE_TEMA` mora em `lib/tema.ts`: `app/layout.tsx` é Server Component e
 * precisa do nome para o `<title>`. Constante importada de um módulo `'use
 * client'` vira stub que lança em runtime — já custou uma rodada inteira aqui
 * (DESAFIOS.md 1.11).
 */
export const NOME_DO_PRODUTO = 'Camarim'

/**
 * O que o produto é, em três palavras, para quem vê só a aba do navegador.
 *
 * Fica aqui e não solto no `metadata` pelo mesmo motivo do nome: é texto de
 * marca, e trocar o codinome tem que ser uma edição só.
 *
 * Em caixa de frase ("festas", não "Festas"), como manda a seção 6 do
 * CLAUDE.md — a regra não abre exceção para título.
 */
export const DESCRITOR_DO_PRODUTO = 'Gestor de festas'

/** O título da aba na raiz: nome + o que é. */
export const TITULO_COMPLETO = `${NOME_DO_PRODUTO} · ${DESCRITOR_DO_PRODUTO}`
