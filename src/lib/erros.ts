/**
 * Erros de aplicação. Um service lança; a rota traduz para HTTP; a interface
 * mostra `mensagem` direto ao usuário.
 *
 * Regra de redação: `mensagem` é texto final em português, caixa baixa, dizendo
 * o que aconteceu e o que fazer. Nunca stack trace, nunca nome de coluna.
 */

export type CodigoErro =
  | 'nao_autenticado'
  | 'sem_organizacao'
  | 'sem_permissao'
  | 'nao_encontrado'
  | 'entrada_invalida'
  | 'conflito'
  | 'regra_de_negocio'

const STATUS_POR_CODIGO: Record<CodigoErro, number> = {
  nao_autenticado: 401,
  sem_organizacao: 403,
  sem_permissao: 403,
  nao_encontrado: 404,
  entrada_invalida: 422,
  conflito: 409,
  regra_de_negocio: 422,
}

export class ErroApp extends Error {
  readonly codigo: CodigoErro
  readonly detalhes?: Record<string, string[]>

  constructor(codigo: CodigoErro, mensagem: string, detalhes?: Record<string, string[]>) {
    super(mensagem)
    this.name = 'ErroApp'
    this.codigo = codigo
    this.detalhes = detalhes
  }

  get status(): number {
    return STATUS_POR_CODIGO[this.codigo]
  }
}

export function naoAutenticado(): ErroApp {
  return new ErroApp('nao_autenticado', 'entre na sua conta para continuar')
}

export function semOrganizacao(): ErroApp {
  return new ErroApp('sem_organizacao', 'você ainda não faz parte de nenhuma organização')
}

export function semPermissao(acao = 'fazer isso'): ErroApp {
  return new ErroApp('sem_permissao', `seu papel não permite ${acao}`)
}

export function naoEncontrado(oQue: string): ErroApp {
  return new ErroApp('nao_encontrado', `${oQue} não encontrado`)
}

export function entradaInvalida(
  mensagem = 'confira os campos destacados',
  detalhes?: Record<string, string[]>,
): ErroApp {
  return new ErroApp('entrada_invalida', mensagem, detalhes)
}

export function conflito(mensagem: string): ErroApp {
  return new ErroApp('conflito', mensagem)
}

export function regraDeNegocio(mensagem: string): ErroApp {
  return new ErroApp('regra_de_negocio', mensagem)
}

export function ehErroApp(valor: unknown): valor is ErroApp {
  return valor instanceof ErroApp
}

/** Violação de índice único do Postgres, para virar mensagem decente. */
export function ehViolacaoDeUnicidade(valor: unknown): boolean {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'code' in valor &&
    (valor as { code?: string }).code === '23505'
  )
}
