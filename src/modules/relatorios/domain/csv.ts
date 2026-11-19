/**
 * Geração de CSV. Função pura: entram linhas, sai texto.
 *
 * Duas decisões que existem por causa do Excel em português, e que mordem
 * sempre que alguém "simplifica" isto (ver DESAFIOS.md 2.4):
 *
 * 1. **Separador é ponto e vírgula.** O Excel pt-BR usa a vírgula como
 *    separador decimal, então um CSV separado por vírgula abre com tudo numa
 *    coluna só. Quem precisa de vírgula é o padrão americano, não o usuário.
 *
 * 2. **BOM UTF-8 na frente.** Sem ele, "Atração" abre como "AtraÃ§Ã£o" no duplo
 *    clique. O BOM não atrapalha quem lê por script; a falta dele quebra quem
 *    lê por duplo clique, que é todo mundo aqui.
 *
 * O terceiro ponto do DESAFIOS — número legível ou reimportável — foi decidido
 * a favor do **legível** (`1.234,56`): quem exporta daqui abre no Excel para
 * conferir com o extrato, não para reimportar noutro sistema. A exportação de
 * portabilidade da LGPD, quando existir, é outra saída e pode usar `1234.56`.
 */

/** O BOM que faz o Excel reconhecer UTF-8 no duplo clique. */
export const BOM = '﻿'

export const SEPARADOR = ';'

/**
 * Escapa um campo.
 *
 * Aspas viram aspas duplicadas, e o campo inteiro é envolvido quando contém
 * separador, aspas ou quebra de linha. É o RFC 4180 — a única parte dele que
 * realmente importa aqui, porque descrição de custo tem ponto e vírgula com
 * mais frequência do que se imagina.
 */
export function escapar(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return ''
  const texto = String(valor)
  if (!/[";\n\r]/.test(texto)) return texto
  return `"${texto.replace(/"/g, '""')}"`
}

/** Monta o texto do CSV, já com BOM e quebras de linha do Windows. */
export function montarCsv(linhas: Array<Array<string | number | null | undefined>>): string {
  const corpo = linhas.map((linha) => linha.map(escapar).join(SEPARADOR)).join('\r\n')
  return `${BOM}${corpo}\r\n`
}

export type Celula = string | number | null | undefined

/** Uma coluna de planilha: o título e como tirar o valor de cada linha. */
export type Coluna<T> = readonly [titulo: string, valor: (linha: T) => Celula]

/** Planilha simples: uma linha de títulos e uma linha por item. */
export function planilha<T>(linhas: readonly T[], colunas: ReadonlyArray<Coluna<T>>): string {
  return montarCsv([
    colunas.map(([titulo]) => titulo),
    ...linhas.map((linha) => colunas.map(([, valor]) => valor(linha))),
  ])
}

/**
 * Centavos como o Excel pt-BR lê: `1.234,56`, sem símbolo de moeda.
 *
 * Sem "R$" de propósito — com o símbolo, a célula vira texto e não soma.
 */
export function valorParaCsv(centavos: number): string {
  const negativo = centavos < 0
  const absoluto = Math.abs(centavos)
  const reais = Math.trunc(absoluto / 100)
  const resto = String(absoluto % 100).padStart(2, '0')
  const comMilhar = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${negativo ? '-' : ''}${comMilhar},${resto}`
}

/**
 * Nome de arquivo seguro, derivado do nome do evento.
 *
 * Acento vira letra simples e o que não é letra, número ou hífen some: um nome
 * de arquivo com "/" ou ":" é recusado pelo Windows e por vários navegadores.
 */
export function nomeDeArquivo(nomeDoEvento: string, dataISO: string): string {
  const base = nomeDoEvento
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'evento'}-${dataISO}.csv`
}

/**
 * Dia civil como o Excel pt-BR reconhece: `17/09/2026`.
 *
 * Com dia da semana e sem ano — "qui, 17 set" — a célula vira texto e não
 * ordena nem filtra por data. O formato de tela e o formato de planilha têm
 * públicos diferentes; este é o da planilha.
 */
export function dataParaCsv(dataISO: string): string {
  const [ano, mes, dia] = dataISO.split('-')
  if (!ano || !mes || !dia) return dataISO
  return `${dia}/${mes}/${ano}`
}
