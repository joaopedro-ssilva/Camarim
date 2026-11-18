/**
 * Preferências de VISUALIZAÇÃO de cada pessoa, por navegador: Cartaz ou Tabela,
 * Pastas ou Lista, o filtro de Contas a pagar, a ordem do Comparativo.
 *
 * Moram num COOKIE, e não só no localStorage, por um motivo que se vê: o
 * servidor lê o cookie e já desenha a tela no modo escolhido. Com localStorage
 * a tela nasceria no padrão e trocaria um quadro depois — a lista de eventos
 * "pulava" de Cartaz para Tabela a cada visita.
 *
 * Não é dado de ninguém além de quem olha, e não vai para o banco. O cookie é
 * escrito pelo navegador e chega como texto que qualquer um pode forjar: por
 * isso a leitura aqui é defensiva (tamanho, formato, só texto) e o gancho
 * (`usePreferencia`) ainda confere o valor contra a lista do que é válido.
 *
 * Arquivo sem import: o layout do servidor e o gancho do cliente leem daqui.
 */

export const COOKIE_DE_PREFERENCIAS = 'preferencias'

/** Um ano. É gosto de tela, não sessão. */
export const VALIDADE_DAS_PREFERENCIAS = 60 * 60 * 24 * 365

const MAXIMO_DE_CHAVES = 24
const MAXIMO_DO_VALOR = 32

export type Preferencias = Record<string, string>

/** Lê o cookie bruto. Qualquer coisa fora do formato vira "sem preferência". */
export function lerPreferencias(bruto: string | undefined): Preferencias {
  if (!bruto || bruto.length > 2048) return {}
  try {
    const objeto: unknown = JSON.parse(decodeURIComponent(bruto))
    if (typeof objeto !== 'object' || objeto === null || Array.isArray(objeto)) return {}
    const limpo: Preferencias = {}
    for (const [chave, valor] of Object.entries(objeto).slice(0, MAXIMO_DE_CHAVES)) {
      if (/^[a-z.]{1,40}$/.test(chave) && typeof valor === 'string' && valor.length <= MAXIMO_DO_VALOR) {
        limpo[chave] = valor
      }
    }
    return limpo
  } catch {
    return {}
  }
}

export function escreverPreferencias(preferencias: Preferencias): string {
  return encodeURIComponent(JSON.stringify(preferencias))
}
