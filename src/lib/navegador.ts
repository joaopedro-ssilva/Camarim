/**
 * "Chrome no Windows", a partir do User-Agent, para a lista de aparelhos
 * conectados. Só o suficiente para a pessoa reconhecer o próprio aparelho: não é
 * identificação, e texto desconhecido vira "Navegador desconhecido".
 *
 * A ordem importa: o Edge e o Opera também dizem "Chrome", e o Chrome diz "Safari".
 */
export function descreverNavegador(agente: string | null | undefined): string {
  if (!agente) return 'Navegador desconhecido'

  const navegador = /Edg(e|A|iOS)?\//.test(agente)
    ? 'Edge'
    : /OPR\/|Opera/.test(agente)
      ? 'Opera'
      : /SamsungBrowser\//.test(agente)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS\//.test(agente)
          ? 'Firefox'
          : /Chrome\/|CriOS\//.test(agente)
            ? 'Chrome'
            : /Safari\//.test(agente)
              ? 'Safari'
              : null

  const sistema = /iPhone/.test(agente)
    ? 'iPhone'
    : /iPad/.test(agente)
      ? 'iPad'
      : /Android/.test(agente)
        ? 'Android'
        : /Windows/.test(agente)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(agente)
            ? 'Mac'
            : /Linux/.test(agente)
              ? 'Linux'
              : null

  if (navegador && sistema) return `${navegador} no ${sistema}`
  return navegador ?? sistema ?? 'Navegador desconhecido'
}
