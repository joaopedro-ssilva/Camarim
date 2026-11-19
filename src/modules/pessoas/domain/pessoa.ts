/**
 * Funções puras de pessoa: normalização e formatação. Sem I/O, sem Drizzle,
 * sem Next. Cada uma tem teste unitário em pessoa.test.ts.
 *
 * Estas rodam nos dois lados: o service normaliza antes de gravar e o
 * componente formata na tela, com a mesma implementação. Duas versões da mesma
 * regra é como um telefone acaba gravado de três jeitos diferentes.
 */
import type { TipoPessoa } from '../schema'
import { ROTULO_TIPO } from '../schema'

/**
 * Guarda só os dígitos. O usuário cola de tudo: '(11) 99999-8888',
 * '+55 11 99999 8888', '11999998888'. O DDI 55 é removido porque o produto é
 * de mercado interno e mantê-lo faria o mesmo número parecer dois.
 */
export function normalizarTelefone(entrada: string | null): string | null {
  if (!entrada) return null
  let digitos = entrada.replace(/\D/g, '')
  if (digitos.length > 11 && digitos.startsWith('55')) digitos = digitos.slice(2)
  if (digitos.length === 0) return null
  return digitos
}

/** '(11) 99999-8888' a partir dos dígitos. Devolve o cru se não reconhecer. */
export function formatarTelefone(digitos: string | null): string {
  if (!digitos) return '—'
  if (digitos.length === 11) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`
  }
  if (digitos.length === 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`
  }
  return digitos
}

/**
 * Aceita '@fulano', 'fulano', 'instagram.com/fulano' e a URL completa com
 * query. Guarda sempre o handle limpo, sem arroba.
 */
export function normalizarInstagram(entrada: string | null): string | null {
  if (!entrada) return null
  let valor = entrada.trim()
  if (valor === '') return null
  valor = valor.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
  valor = valor.replace(/^instagram\.com\//i, '')
  valor = valor.split(/[/?#]/)[0] ?? ''
  valor = valor.replace(/^@+/, '')
  valor = valor.trim()
  return valor === '' ? null : valor
}

export function urlDoInstagram(handle: string | null): string | null {
  return handle ? `https://instagram.com/${handle}` : null
}

/** 'DJ · fornecedor'. Ordem estável para a coluna não dançar entre linhas. */
const ORDEM_TIPOS: TipoPessoa[] = ['dj', 'equipe', 'promoter', 'fornecedor', 'outro']

export function ordenarTipos(tipos: readonly string[]): TipoPessoa[] {
  const validos = tipos.filter((tipo): tipo is TipoPessoa =>
    ORDEM_TIPOS.includes(tipo as TipoPessoa),
  )
  const unicos = [...new Set(validos)]
  return unicos.sort((a, b) => ORDEM_TIPOS.indexOf(a) - ORDEM_TIPOS.indexOf(b))
}

export function rotularTipos(tipos: readonly string[]): string {
  const ordenados = ordenarTipos(tipos)
  if (ordenados.length === 0) return '—'
  return ordenados.map((tipo) => ROTULO_TIPO[tipo]).join(' · ')
}

/**
 * Busca local, para o filtro da lista responder sem ida ao servidor.
 * Ignora acento e caixa: quem procura "jose" precisa achar "José".
 */
export function normalizarBusca(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export function combinaComBusca(
  pessoa: { nome: string; instagram: string | null; telefone: string | null },
  busca: string,
): boolean {
  const termo = normalizarBusca(busca)
  if (termo === '') return true
  if (normalizarBusca(pessoa.nome).includes(termo)) return true
  if (pessoa.instagram && normalizarBusca(pessoa.instagram).includes(termo)) return true
  // Busca por telefone só faz sentido em dígitos.
  const digitos = termo.replace(/\D/g, '')
  if (digitos.length >= 4 && pessoa.telefone?.includes(digitos)) return true
  return false
}

/**
 * O que sobra de uma pessoa depois do pedido de exclusão por LGPD, quando ela
 * não pode ser apagada porque há custo de evento apontando para ela.
 *
 * A exigência da seção 5 é "remover ou anonimizar o registro, não apenas
 * ocultar". Some todo dado pessoal identificável; fica um registro sem pessoa,
 * só para o custo histórico continuar tendo a quem se referir.
 */
export interface PessoaAnonimizada {
  nome: string
  telefone: null
  email: null
  instagram: null
  chavePix: null
  observacoes: null
  valorPadraoCentavos: null
  ativo: false
}

/**
 * O nome fixo e `ativo: false` são também o sinal para o banco anonimizar o
 * histórico dessa pessoa no registro de atividade (gatilho `zz_anonimizar_remocao`,
 * db/sql/auditoria.sql). Mudou aqui, muda lá.
 */
export function dadosAnonimizados(): PessoaAnonimizada {
  return {
    nome: 'pessoa removida',
    telefone: null,
    email: null,
    instagram: null,
    chavePix: null,
    observacoes: null,
    valorPadraoCentavos: null,
    ativo: false,
  }
}
