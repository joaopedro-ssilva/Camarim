/**
 * Contratos do cronograma de divulgação.
 *
 * A campanha guarda uma janela em DIA CIVIL; o post guarda um INSTANTE, porque
 * "18h de sexta" é hora de verdade e precisa do fuso da organização para virar
 * UTC. A conversão acontece no service, com `localParaUtc` — nunca no cliente.
 */
import { z } from 'zod'

export const statusPost = z.enum(['planejado', 'publicado', 'cancelado'])
export type StatusPost = z.infer<typeof statusPost>

export const ROTULO_STATUS_POST: Record<StatusPost, string> = {
  planejado: 'Planejado',
  publicado: 'Publicado',
  cancelado: 'Cancelado',
}

const dataCivil = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'data inválida')

const dataHoraLocal = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/, 'data e hora inválidas')

const titulo = z.string().trim().max(120, 'no máximo 120 caracteres').nullish()
const observacao = z.string().trim().max(500, 'no máximo 500 caracteres').nullish()

export const criarCampanha = z.object({
  eventoId: z.uuid(),
  nome: z.string().trim().max(80, 'no máximo 80 caracteres').nullish(),
  dataInicio: dataCivil,
  dataFim: dataCivil,
})

export const atualizarCampanha = z.object({
  nome: z.string().trim().max(80, 'no máximo 80 caracteres').nullish(),
  dataInicio: dataCivil.optional(),
  dataFim: dataCivil.optional(),
})

export const criarPost = z.object({
  campanhaId: z.uuid(),
  canalId: z.uuid('escolha um canal'),
  /** Hora local da ORGANIZAÇÃO, não do navegador. */
  dataHoraLocal,
  titulo,
  observacao,
})

export const atualizarPost = z.object({
  canalId: z.uuid().optional(),
  dataHoraLocal: dataHoraLocal.optional(),
  titulo,
  observacao,
  status: statusPost.optional(),
})

export type EntradaCriarCampanha = z.infer<typeof criarCampanha>
export type EntradaAtualizarCampanha = z.infer<typeof atualizarCampanha>
export type EntradaCriarPost = z.infer<typeof criarPost>
export type EntradaAtualizarPost = z.infer<typeof atualizarPost>
