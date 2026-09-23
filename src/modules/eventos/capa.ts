/**
 * Foto do cartaz do evento — PRÉ-ESTRUTURA.
 *
 * O design da tela Eventos pede "Adicionar foto" em cada cartaz. Upload de
 * arquivo está fora do escopo do MVP (seção 2 da especificação), então o que
 * existe hoje é o contrato e o lugar de encaixe, no mesmo molde do comprovante
 * de pagamento (`custos/comprovante.ts`):
 *
 *  - `evento.capa_url` existe e fica null até haver armazenamento;
 *  - o cartaz já troca a arte gerada pela foto quando a URL existe;
 *  - a tela aceita o arquivo, valida aqui e mostra uma PRÉVIA local, dizendo
 *    com todas as letras que ela não foi salva.
 *
 * Para ligar de verdade: um armazenamento (Vercel Blob, S3) que devolva a URL,
 * uma rota que receba o arquivo e grave `capa_url` pelo service de eventos. A
 * prévia local vira o estado otimista dessa mutação.
 */

export const ACEITE_DE_CAPA = 'image/jpeg,image/png,image/webp'

/** 5 MB: sobra para uma arte de divulgação exportada para rede social. */
export const TAMANHO_MAXIMO_DE_CAPA = 5 * 1024 * 1024

/** Devolve a mensagem de erro para a tela, ou null se o arquivo serve. */
export function validarCapa(arquivo: { type: string; size: number }): string | null {
  if (!ACEITE_DE_CAPA.split(',').includes(arquivo.type)) return 'envie uma imagem JPG, PNG ou WebP'
  if (arquivo.size > TAMANHO_MAXIMO_DE_CAPA) return 'a imagem passa de 5 MB'
  return null
}
