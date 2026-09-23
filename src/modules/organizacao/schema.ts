import { z } from 'zod'

/**
 * Contratos da organização.
 *
 * O fuso é lista FECHADA dos fusos do Brasil, e não campo livre: ele decide em
 * que dia uma festa que vira a madrugada é contada (lib/dates.ts), e um fuso
 * digitado errado desloca o mês inteiro sem ninguém perceber.
 */
export const FUSOS_HORARIOS = [
  'America/Sao_Paulo',
  'America/Bahia',
  'America/Fortaleza',
  'America/Recife',
  'America/Belem',
  'America/Manaus',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
] as const

export type FusoHorario = (typeof FUSOS_HORARIOS)[number]

export const ROTULO_FUSO: Record<FusoHorario, string> = {
  'America/Sao_Paulo': 'São Paulo (UTC−3)',
  'America/Bahia': 'Salvador (UTC−3)',
  'America/Fortaleza': 'Fortaleza (UTC−3)',
  'America/Recife': 'Recife (UTC−3)',
  'America/Belem': 'Belém (UTC−3)',
  'America/Manaus': 'Manaus (UTC−4)',
  'America/Cuiaba': 'Cuiabá (UTC−4)',
  'America/Porto_Velho': 'Porto Velho (UTC−4)',
  'America/Rio_Branco': 'Rio Branco (UTC−5)',
  'America/Noronha': 'Fernando de Noronha (UTC−2)',
}

/** Rótulo curto para a pílula do cabeçalho: "São Paulo · UTC−3". */
export function rotuloCurtoDoFuso(fuso: string): string {
  const rotulo = ROTULO_FUSO[fuso as FusoHorario]
  if (!rotulo) return fuso
  return rotulo.replace(/ \((UTC[^)]*)\)$/, ' · $1')
}

export const atualizarDadosDaOrganizacao = z.object({
  nome: z.string().trim().min(1, 'dê um nome à organização').max(80, 'no máximo 80 caracteres'),
  nomeFantasia: z
    .string()
    .trim()
    .max(40, 'no máximo 40 caracteres')
    .nullish()
    .transform((valor) => (valor ? valor : null)),
  timezone: z.enum(FUSOS_HORARIOS, 'escolha um fuso horário'),
})

export type EntradaAtualizarDadosDaOrganizacao = z.input<typeof atualizarDadosDaOrganizacao>
