/**
 * Utilidades de interface que não valem uma dependência.
 *
 * `cn` junta classes condicionais. Não é tailwind-merge e não resolve conflito
 * entre classes: a convenção do projeto é o componente base não repetir a
 * propriedade que o chamador vai querer sobrescrever.
 */
export type ValorDeClasse = string | false | null | undefined

export function cn(...valores: ValorDeClasse[]): string {
  let saida = ''
  for (const valor of valores) {
    if (!valor) continue
    saida = saida === '' ? valor : `${saida} ${valor}`
  }
  return saida
}

/** Plural simples em português, para contagem em tela. */
export function plural(quantidade: number, singular: string, plural: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`
}

/** Primeira letra maiúscula, sem mexer no resto. */
export function capitalizar(texto: string): string {
  return texto.length === 0 ? texto : texto[0]!.toUpperCase() + texto.slice(1)
}

/** Iniciais para avatar de membro. */
export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0]!.slice(0, 2).toUpperCase()
  return `${partes[0]![0]}${partes[partes.length - 1]![0]}`.toUpperCase()
}
