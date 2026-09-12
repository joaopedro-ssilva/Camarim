/**
 * Cliente HTTP do navegador. Camada fina sobre fetch que devolve erro tipado,
 * para a mutação otimista saber o que reverter e o que mostrar.
 */

export class ErroDeRequisicao extends Error {
  readonly status: number
  readonly codigo: string
  readonly campos?: Record<string, string[]>

  constructor(
    status: number,
    mensagem: string,
    codigo: string,
    campos?: Record<string, string[]>,
  ) {
    super(mensagem)
    this.name = 'ErroDeRequisicao'
    this.status = status
    this.codigo = codigo
    this.campos = campos
  }
}

interface CorpoDeErro {
  erro?: string
  codigo?: string
  campos?: Record<string, string[]>
}

async function tratar<T>(resposta: Response): Promise<T> {
  if (resposta.status === 204) return undefined as T
  const texto = await resposta.text()
  const corpo: unknown = texto ? JSON.parse(texto) : null

  if (!resposta.ok) {
    const erro = (corpo ?? {}) as CorpoDeErro
    throw new ErroDeRequisicao(
      resposta.status,
      erro.erro ?? 'não consegui completar a ação',
      erro.codigo ?? 'desconhecido',
      erro.campos,
    )
  }
  return corpo as T
}

export async function buscar<T>(url: string, sinal?: AbortSignal): Promise<T> {
  const resposta = await fetch(url, {
    method: 'GET',
    headers: { accept: 'application/json' },
    ...(sinal ? { signal: sinal } : {}),
  })
  return tratar<T>(resposta)
}

async function comCorpo<T>(metodo: string, url: string, dados?: unknown): Promise<T> {
  const resposta = await fetch(url, {
    method: metodo,
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    ...(dados === undefined ? {} : { body: JSON.stringify(dados) }),
  })
  return tratar<T>(resposta)
}

export function criar<T>(url: string, dados: unknown): Promise<T> {
  return comCorpo<T>('POST', url, dados)
}

export function atualizar<T>(url: string, dados: unknown): Promise<T> {
  return comCorpo<T>('PATCH', url, dados)
}

export function substituir<T>(url: string, dados: unknown): Promise<T> {
  return comCorpo<T>('PUT', url, dados)
}

export function remover<T = void>(url: string): Promise<T> {
  return comCorpo<T>('DELETE', url)
}

/** Mensagem pronta para toast, sem expor código interno. */
export function mensagemDoErro(erro: unknown): string {
  if (erro instanceof ErroDeRequisicao) return erro.message
  if (erro instanceof Error && erro.message) return erro.message
  return 'não consegui completar a ação'
}
