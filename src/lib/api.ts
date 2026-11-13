/**
 * Cola entre Route Handler e service.
 *
 * A rota não tem lógica: lê o corpo, valida com Zod, chama o service, devolve
 * JSON. Todo erro conhecido vira status e mensagem em português; todo erro
 * desconhecido vira 500 genérico e vai para o Sentry, nunca para a tela.
 */
import { NextResponse } from 'next/server'
import { ZodError, type ZodType } from 'zod'
import { ehErroApp, ehRecusaDeAcesso, ehViolacaoDeUnicidade, entradaInvalida } from './erros'
import { TAMANHO_MAXIMO_DE_IMAGEM } from './tamanho-de-imagem'

export interface CorpoDeErro {
  erro: string
  codigo: string
  campos?: Record<string, string[]>
}

/** Transforma issues do Zod no formato que o formulário consome. */
export function camposDoZodError(erro: ZodError): Record<string, string[]> {
  const campos: Record<string, string[]> = {}
  for (const issue of erro.issues) {
    const chave = issue.path.length > 0 ? issue.path.join('.') : '_'
    const atual = campos[chave]
    if (atual) atual.push(issue.message)
    else campos[chave] = [issue.message]
  }
  return campos
}

/**
 * Envelope de toda rota. Uso:
 *
 *   export const GET = () => responder(async () => servico.listar())
 */
export async function responder<T>(
  executar: () => Promise<T>,
  status = 200,
): Promise<NextResponse<T | CorpoDeErro>> {
  try {
    const dados = await executar()
    return NextResponse.json(dados, { status })
  } catch (erro) {
    if (ehErroApp(erro)) {
      return NextResponse.json(
        { erro: erro.message, codigo: erro.codigo, ...(erro.detalhes && { campos: erro.detalhes }) },
        { status: erro.status },
      )
    }
    if (erro instanceof ZodError) {
      return NextResponse.json(
        {
          erro: 'confira os campos destacados',
          codigo: 'entrada_invalida',
          campos: camposDoZodError(erro),
        },
        { status: 422 },
      )
    }
    if (ehViolacaoDeUnicidade(erro)) {
      return NextResponse.json(
        { erro: 'já existe um registro com esses dados', codigo: 'conflito' },
        { status: 409 },
      )
    }
    if (ehRecusaDeAcesso(erro)) {
      return NextResponse.json(
        { erro: 'seu acesso a este evento não permite essa mudança', codigo: 'sem_permissao' },
        { status: 403 },
      )
    }
    // Nada de vazar detalhe de banco para a tela.
    //
    // O `onRequestError` da instrumentação NÃO pega este erro: ele já foi
    // capturado aqui pelo try/catch, então nunca bubbla para o framework. Por
    // isso a captura é explícita — sem ela o comentário "vai para o Sentry"
    // seria mentira. Gated pelo DSN e com import dinâmico para não puxar o
    // pacote quando a telemetria está desligada.
    console.error('erro não tratado em rota', erro)
    await registrarNoSentry(erro)
    return NextResponse.json(
      { erro: 'algo deu errado do nosso lado. tente de novo.', codigo: 'interno' },
      { status: 500 },
    )
  }
}

/** Lê e valida o corpo JSON. Corpo malformado vira 422, não 500. */
export async function lerCorpo<T>(requisicao: Request, contrato: ZodType<T>): Promise<T> {
  let bruto: unknown
  try {
    bruto = await requisicao.json()
  } catch {
    throw new ZodError([
      { code: 'custom', path: [], message: 'corpo da requisição não é JSON válido' },
    ])
  }
  return contrato.parse(bruto)
}

/**
 * Lê a imagem de um formulário multipart (campo `arquivo`). Recusa pelo tamanho
 * declarado ANTES de ler o corpo, para um envio enorme não ocupar a função à toa.
 * Conferir o que é o arquivo é com `lib/imagem.ts`, que decodifica de verdade.
 */
export async function lerImagem(requisicao: Request): Promise<Buffer> {
  const declarado = Number(requisicao.headers.get('content-length') ?? 0)
  if (declarado > TAMANHO_MAXIMO_DE_IMAGEM + 64 * 1024) {
    throw entradaInvalida('a imagem passa de 4 MB')
  }
  let formulario: FormData
  try {
    formulario = await requisicao.formData()
  } catch {
    throw entradaInvalida('envie a imagem num formulário')
  }
  const arquivo = formulario.get('arquivo')
  if (!(arquivo instanceof Blob)) throw entradaInvalida('escolha uma imagem')
  if (arquivo.size > TAMANHO_MAXIMO_DE_IMAGEM) throw entradaInvalida('a imagem passa de 4 MB')
  return Buffer.from(await arquivo.arrayBuffer())
}

/** Valida query string com o mesmo rigor do corpo. */
export function lerBusca<T>(requisicao: Request, contrato: ZodType<T>): T {
  const url = new URL(requisicao.url)
  const objeto: Record<string, string> = {}
  for (const [chave, valor] of url.searchParams.entries()) {
    objeto[chave] = valor
  }
  return contrato.parse(objeto)
}

/**
 * Manda um erro desconhecido para o Sentry, se houver DSN.
 *
 * Fica aqui e não inline para o `responder()` continuar legível, e para os
 * outros lugares que geram resposta sem passar pelo envelope — a rota de
 * exportação CSV, por exemplo — usarem exatamente o mesmo caminho.
 */
export async function registrarNoSentry(erro: unknown): Promise<void> {
  if (!process.env.SENTRY_DSN) return
  try {
    const Sentry = await import('@sentry/nextjs')
    Sentry.captureException(erro)
  } catch {
    // Telemetria nunca derruba a resposta ao usuário. Se o próprio Sentry
    // falhar, o console.error de quem chamou já registrou o original.
  }
}
