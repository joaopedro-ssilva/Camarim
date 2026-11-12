/**
 * O sistema consegue mandar e-mail?
 *
 * Sem RESEND_API_KEY, `lib/email.ts` não envia: escreve o e-mail no log do
 * servidor. Em desenvolvimento isso é o que se quer — dá para percorrer
 * cadastro, convite e recuperação copiando o link do console. Em PRODUÇÃO é
 * um buraco: a pessoa espera um e-mail que nunca chega. Lá, toda função que
 * depende de e-mail abre o modal "Em breve" (`ui/modal-em-breve.tsx`) em vez de
 * fingir que funcionou.
 *
 * Arquivo à parte, sem import nenhum, de propósito: `lib/email.ts` carrega o
 * SDK do Resend, e o layout raiz só precisa desta pergunta.
 *
 * Lido no layout raiz, que é renderizado no build para as páginas estáticas:
 * ao ligar a chave na Vercel, faça um deploy novo (trocar variável de ambiente
 * já exige isso lá).
 */
export function emailDisponivel(): boolean {
  return Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== 'production'
}
