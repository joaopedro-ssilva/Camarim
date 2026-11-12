/**
 * Contrato de entrada do registro de atividade.
 *
 * O módulo só LÊ: quem escreve é o gatilho do banco (src/db/sql/auditoria.sql)
 * e, para a equipe, `lib/registro-de-equipe.ts`.
 */
import { z } from 'zod'

export const ACOES_REGISTRADAS = ['criou', 'alterou', 'excluiu'] as const
export type AcaoRegistrada = (typeof ACOES_REGISTRADAS)[number]

/**
 * O cursor é o instante do último item visto, com a precisão do banco
 * (microssegundos), mais o id para desempatar. Converter para `Date` no meio do
 * caminho cortaria os microssegundos e a página seguinte repetiria ou pularia
 * linhas da mesma transação.
 */
export const filtroDeAtividade = z.object({
  cursor: z
    .string()
    .regex(/^[0-9:.+\- ]{19,40}\|[0-9a-f-]{36}$/i, 'cursor inválido')
    .optional(),
  usuarioId: z.uuid().optional(),
  eventoId: z.uuid().optional(),
})

export type FiltroDeAtividade = z.infer<typeof filtroDeAtividade>

export const ITENS_POR_PAGINA = 50
