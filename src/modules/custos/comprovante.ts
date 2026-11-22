/**
 * Comprovante de pagamento — PRÉ-ESTRUTURA.
 *
 * O design pede "Anexar PDF ou foto" no registro de pagamento. Upload de
 * arquivo está fora do escopo do MVP (seção 2 da especificação), então o que
 * existe hoje é o contrato e o lugar de encaixe:
 *
 *  - `custo_evento.comprovante_nome` guarda o nome do arquivo escolhido;
 *  - a tela aceita o arquivo, valida tipo e tamanho aqui, e grava só o nome.
 *
 * Para ligar o envio de verdade: criar a coluna da URL (a antiga, sempre nula,
 * saiu na limpeza de 2026-11), guardar o arquivo por `lib/armazenamento.ts` e
 * gravar a URL em `registrarPagamento`. Na tela, só falta mostrar o link.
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
