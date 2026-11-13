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

/**
 * Envia uma imagem (logo, foto do cartaz) como multipart, campo `arquivo`.
 *
 * Antes de subir, REDUZ no navegador: foto de celular passa fácil de 4 MB, que é
 * o teto de uma função da Vercel, e o servidor vai reduzir de qualquer jeito.
 * Reduzir aqui é só para caber na viagem — quem decide o que vale como imagem,
 * e tira os metadados, é o servidor (lib/imagem.ts), nunca esta função.
 */
export async function enviarImagem<T>(url: string, arquivo: File, ladoMaximo = 2400): Promise<T> {
  const corpo = new FormData()
  corpo.append('arquivo', await reduzir(arquivo, ladoMaximo), 'imagem')
  const resposta = await fetch(url, { method: 'POST', body: corpo, headers: { accept: 'application/json' } })
  return tratar<T>(resposta)
}

async function reduzir(arquivo: File, ladoMaximo: number): Promise<Blob> {
  // GIF animado e formato que o navegador não abre seguem como vieram: o
  // servidor decide. Imagem já pequena também não precisa de canvas.
  if (arquivo.size < 1.5 * 1024 * 1024 || typeof createImageBitmap !== 'function') return arquivo
  try {
    const bitmap = await createImageBitmap(arquivo)
    const escala = Math.min(1, ladoMaximo / Math.max(bitmap.width, bitmap.height))
    const largura = Math.round(bitmap.width * escala)
    const altura = Math.round(bitmap.height * escala)
    const tela = document.createElement('canvas')
    tela.width = largura
    tela.height = altura
    tela.getContext('2d')?.drawImage(bitmap, 0, 0, largura, altura)
    bitmap.close()
    const reduzida = await new Promise<Blob | null>((pronto) => tela.toBlob(pronto, 'image/jpeg', 0.9))
    return reduzida && reduzida.size < arquivo.size ? reduzida : arquivo
  } catch {
    return arquivo
  }
}
