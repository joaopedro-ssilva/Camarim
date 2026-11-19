/**
 * Os dados que os termos de uso e a política de privacidade citam, num lugar só.
 *
 * O TEXTO mora em `components/legal/`. O que muda sem mudar o texto — quem é o
 * responsável, o canal de contato, os fornecedores — mora aqui, para que a
 * virada para a VPS (docs/DEPLOY-VPS.md, Fase D) seja trocar uma lista, e não
 * caçar nome de empresa no meio de parágrafo.
 *
 * O aceite é gravado em `user.termos_versao` e `user.termos_aceitos_em` no
 * cadastro (`lib/auth.ts`). Mudou o texto de forma que importa para quem usa?
 * Suba `VERSAO_DOS_TERMOS` — é o que permite saber quem aceitou o quê.
 */

/** Data da versão vigente, AAAA-MM-DD. A de 2026-09-10 era o esqueleto sem texto. */
export const VERSAO_DOS_TERMOS = '2026-11-19'

/**
 * Quem responde pelo sistema. Campo vazio aparece na página como "a preencher",
 * em destaque: documento legal com dado inventado é pior do que com lacuna à
 * vista. PENDENTE do dono do produto (docs/REVISAO-DE-FLUXOS-E-LGPD.md, seção 6).
 */
export const RESPONSAVEL = {
  /** Razão social de quem opera o sistema. */
  nome: '',
  /** CNPJ (ou CPF, se for pessoa física). */
  documento: '',
  /** Endereço para correspondência. */
  endereco: '',
  /** E-mail para assuntos de privacidade e pedidos de titulares. */
  emailDePrivacidade: '',
  /** Cidade do foro escolhido nos termos. */
  foro: '',
} as const

/**
 * Os termos só são cobrados de quem já tem conta (modal de aceite, montado pela
 * casca) quando o texto está COMPLETO. Pedir a um cliente que aceite um
 * documento com "razão social a preencher" é pedir aceite de nada — e obrigaria
 * todo mundo a aceitar de novo quando os dados chegassem.
 *
 * Ao preencher `RESPONSAVEL`, suba também `VERSAO_DOS_TERMOS`: quem se cadastrou
 * no meio aceitou a versão com lacunas, e assim aceita a completa.
 */
export const TERMOS_COMPLETOS = Object.values(RESPONSAVEL).every((valor) => valor.length > 0)

export interface Fornecedor {
  nome: string
  papel: string
  /** Onde o dado fica, como o fornecedor informa. */
  onde: string
}

/**
 * Suboperadores: quem trata dado em nosso nome. HOJE (Vercel + Neon). Na virada
 * para a VPS, troque por Oracle Cloud (região escolhida) e Cloudflare R2, mantenha
 * o Resend, e suba a versão dos termos.
 */
export const FORNECEDORES: readonly Fornecedor[] = [
  {
    nome: 'Vercel Inc.',
    papel: 'Hospedagem do sistema e armazenamento das imagens (logo e foto do cartaz)',
    onde: 'Servidores em São Paulo (Brasil); empresa sediada nos EUA',
  },
  {
    nome: 'Neon Inc.',
    papel: 'Banco de dados',
    onde: 'Servidores em São Paulo (Brasil); empresa sediada nos EUA',
  },
  {
    nome: 'Resend Inc.',
    papel: 'Envio dos e-mails do sistema (confirmação, senha, convite)',
    onde: 'Estados Unidos',
  },
]
