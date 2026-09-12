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
 * A cor de identidade de cada tipo de pessoa.
 *
 * ## Por que NAO e verde
 *
 * O pedido do dono do produto foi "a tag de cada pessoa podia ficar em verde
 * pra tela ter mais contraste". O objetivo (contraste) esta certo; o verde,
 * nao. Verde e o acento, e acento significa ACAO e ESTADO ATIVO (secao 8, regra
 * 1). Uma lista de doze pessoas com vinte chips verdes faz duas coisas ruins:
 * gasta o orcamento de 10 0e acento na tela, e faz chip de classificacao
 * parecer clicavel.
 *
 * Tipo de pessoa e classificacao — responde QUEM e, nao o que fazer. Essa
 * pergunta ja tem camada propria no sistema: a cor de identidade. Entao o chip
 * usa a paleta fechada, uma cor fixa por tipo, e o contraste vem dai.
 *
 * Cor FIXA por tipo, e nao derivada do nome: aqui o valor e categorico e
 * pequeno (cinco), entao a memoria visual funciona melhor com mapa estavel do
 * que com hash. DJ e sempre violeta.
 */
export const COR_DO_TIPO: Record<TipoPessoa, CorDeIdentidade> = {
  dj: "violeta",
  promoter: "azul",
  fornecedor: "ambar",
  equipe: "turquesa",
  outro: "ardosia",
}
