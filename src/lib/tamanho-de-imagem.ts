/**
 * 4 MB. O limite de corpo de requisição de uma função da Vercel é 4,5 MB, e o
 * formulário (multipart) ocupa um pouco além do arquivo. A tela reduz a imagem
 * antes de enviar, então na prática chega bem menos que isso.
 *
 * Arquivo à parte, sem import nenhum: `lib/api.ts` (toda rota) e a tela leem o
 * número, e nenhum dos dois pode carregar o `sharp` de `lib/imagem.ts` junto.
 */
export const TAMANHO_MAXIMO_DE_IMAGEM = 4 * 1024 * 1024
