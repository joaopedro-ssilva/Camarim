import { z } from 'zod'
import type { CorDeIdentidade } from '@/lib/cores'

/**
 * Uma tabela `pessoa` com `tipos`, nunca uma tabela por papel (seção 12).
 * O mesmo sujeito é DJ num evento e fornecedor de som no outro.
 *
 * LGPD (seção 5): o MVP coleta nome, telefone, e-mail, Instagram e chave Pix.
 * Não coleta CPF, RG, endereço nem foto. Se aparecer campo novo de dado
 * pessoal, ele precisa passar pela política de privacidade antes do código.
 */
export const tipoPessoa = z.enum(['dj', 'equipe', 'promoter', 'fornecedor', 'outro'])
export type TipoPessoa = z.infer<typeof tipoPessoa>

export const ROTULO_TIPO: Record<TipoPessoa, string> = {
  dj: 'DJ',
  equipe: 'Equipe',
  promoter: 'Promoter',
  fornecedor: 'Fornecedor',
  outro: 'Outro',
}

/** Campo de texto opcional: string vazia do formulário vira null no banco. */
const textoOpcional = (max: number, mensagem?: string) =>
  z
    .string()
    .trim()
    .max(max, mensagem ?? `no máximo ${max} caracteres`)
    .transform((valor) => (valor === '' ? null : valor))
    .nullish()
    .transform((valor) => valor ?? null)

export const criarPessoa = z.object({
  nome: z.string().trim().min(1, 'o nome é obrigatório').max(120, 'no máximo 120 caracteres'),
  tipos: z.array(tipoPessoa).min(1, 'escolha pelo menos um tipo'),
  telefone: textoOpcional(30),
  email: z
    .union([z.literal(''), z.email('e-mail inválido')])
    .nullish()
    .transform((valor) => (valor ? valor : null)),
  instagram: textoOpcional(60),
  /** Dinheiro sempre em centavos inteiros. Nunca float, nem no contrato. */
  valorPadraoCentavos: z
    .number()
    .int('valor precisa estar em centavos')
    .min(0, 'valor não pode ser negativo')
    .nullish()
    .transform((valor) => valor ?? null),
  chavePix: textoOpcional(140),
  observacoes: textoOpcional(1000),
})

export const atualizarPessoa = criarPessoa.partial().extend({
  ativo: z.boolean().optional(),
})

export const filtroPessoas = z.object({
  busca: z.string().trim().max(80).optional(),
  tipo: tipoPessoa.optional(),
  incluirInativas: z
    .union([z.boolean(), z.literal('true'), z.literal('false')])
    .optional()
    .transform((valor) => valor === true || valor === 'true'),
})

export type EntradaCriarPessoa = z.infer<typeof criarPessoa>
export type EntradaAtualizarPessoa = z.infer<typeof atualizarPessoa>
export type FiltroPessoas = z.infer<typeof filtroPessoas>

/**
 * A cor de cada tipo de pessoa — a do design system (tela de Pessoas e
 * "Marcadores e fichas"): DJ lima, promoter âmbar, equipe violeta, fornecedor
 * neutro.
 *
 * A versão anterior recusava o verde para DJ porque verde era o acento de
 * AÇÃO. O design redefiniu o lima como marca e o trouxe para a identidade (a
 * série "Quarta Universitária" também é lima), e o design vale.
 *
 * Cor FIXA por tipo, e não derivada do nome: aqui o valor é categórico e
 * pequeno (cinco), então a memória visual funciona melhor com mapa estável do
 * que com hash. DJ é sempre lima.
 */
export const COR_DO_TIPO: Record<TipoPessoa, CorDeIdentidade> = {
  dj: 'lima',
  promoter: 'ambar',
  fornecedor: 'neutra',
  equipe: 'violeta',
  outro: 'lilas',
}
