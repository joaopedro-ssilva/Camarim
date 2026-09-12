/**
 * A fronteira entre o servidor e o navegador.
 *
 * O problema: os tipos dos services falam em `Date`, mas JSON não tem Date. O
 * dado inicial que desce pelo Server Component chega com `Date` de verdade
 * (a serialização do React trata isso); o mesmo dado buscado depois pela API
 * chega como string ISO. Se a interface não souber a diferença, a tela mostra
 * a data certa no primeiro carregamento e quebra na primeira revalidação —
 * o tipo de bug que só aparece em produção.
 *
 * A solução é explícita: `Serializado<T>` descreve o que atravessa a rede, e
 * cada módulo expõe uma função que reidrata o que recebeu.
 */
export type Serializado<T> = T extends Date
  ? string
  : T extends Array<infer Item>
    ? Array<Serializado<Item>>
    : T extends object
      ? { [Chave in keyof T]: Serializado<T[Chave]> }
      : T

export function paraData(valor: Date | string): Date {
  return valor instanceof Date ? valor : new Date(valor)
}

export function paraDataOpcional(valor: Date | string | null | undefined): Date | null {
  if (valor === null || valor === undefined) return null
  return paraData(valor)
}
