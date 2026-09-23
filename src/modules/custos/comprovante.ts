/**
 * Comprovante de pagamento — PRÉ-ESTRUTURA.
 *
 * O design pede "Anexar PDF ou foto" no registro de pagamento. Upload de
 * arquivo está fora do escopo do MVP (seção 2 da especificação), então o que
 * existe hoje é o contrato e o lugar de encaixe:
 *
 *  - `custo_evento.comprovante_nome` guarda o nome do arquivo escolhido;
 *  - `custo_evento.comprovante_url` fica null até existir armazenamento;
 *  - a tela aceita o arquivo, valida tipo e tamanho aqui, e grava só o nome.
 *
 * Para ligar o envio de verdade: implementar um armazenamento (Vercel Blob, S3)
 * que devolva a URL, chamar do service de custos dentro de `registrarPagamento`
 * e gravar `comprovante_url`. Nada na tela precisa mudar além de mostrar o link.
 */

/** O que o seletor de arquivo aceita. */
export const TIPOS_DE_COMPROVANTE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']

export const ACEITE_DE_COMPROVANTE = '.pdf,image/*'

/** 10 MB: o bastante para uma foto de celular ou um PDF de boleto. */
export const TAMANHO_MAXIMO_DE_COMPROVANTE = 10 * 1024 * 1024

/** Devolve a mensagem de erro para a tela, ou null se o arquivo serve. */
export function validarComprovante(arquivo: { type: string; size: number }): string | null {
  const ehImagem = arquivo.type.startsWith('image/')
  if (!ehImagem && !TIPOS_DE_COMPROVANTE.includes(arquivo.type)) {
    return 'envie um PDF ou uma foto'
  }
  if (arquivo.size > TAMANHO_MAXIMO_DE_COMPROVANTE) {
    return 'o arquivo passa de 10 MB'
  }
  return null
}
