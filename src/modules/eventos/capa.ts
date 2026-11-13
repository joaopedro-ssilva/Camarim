/**
 * Foto do cartaz do evento: o que a TELA confere antes de enviar.
 *
 * É filtro de conveniência, para recusar na hora o que obviamente não serve.
 * Quem decide de verdade é o servidor (lib/imagem.ts), que decodifica o
 * arquivo, recusa o que não é imagem e recomprime para WebP.
 */

export const ACEITE_DE_CAPA = 'image/jpeg,image/png,image/webp'

/**
 * 25 MB no navegador, contra 4 MB no servidor: a tela reduz a foto antes de
 * enviar (`enviarImagem` em lib/http.ts), então uma foto de celular grande
 * chega bem abaixo do teto. Acima disto, nem vale tentar.
 */
export const TAMANHO_MAXIMO_DE_CAPA = 25 * 1024 * 1024

/** Devolve a mensagem de erro para a tela, ou null se o arquivo serve. */
export function validarCapa(arquivo: { type: string; size: number }): string | null {
  if (!ACEITE_DE_CAPA.split(',').includes(arquivo.type)) return 'envie uma imagem JPG, PNG ou WebP'
  if (arquivo.size > TAMANHO_MAXIMO_DE_CAPA) return 'a imagem passa de 25 MB'
  return null
}
