/**
 * Transforma uma linha do registro de atividade em português.
 *
 * O banco guarda o que mudou com os nomes de coluna (`valor_realizado_centavos:
 * 250000`); a tela precisa dizer "Valor final: R$ 2.500,00". Isto é função
 * pura e testada porque um rótulo errado aqui é pior que nenhum: a auditoria é
 * lida justamente quando alguém desconfia de um número.
 *
 * O vocabulário é o do resto do sistema — "Previsto", "Valor final", "Pago" vêm
 * de `relatorios/domain/cenario.ts`, e os rótulos de situação, forma de
 * pagamento e afins vêm do contrato de cada módulo. Nada é reescrito aqui.
 */
import { NOMES_DE_AJUSTE, type NomeDeAjuste } from '@/lib/ajustes'
import { formatarData, formatarDataHora } from '@/lib/dates'
import { bpsDePercentual, formatarBRL, formatarPercentual } from '@/lib/money'
import { corDeIdentidade, ROTULO_DA_COR } from '@/lib/cores'
import { ehPapelValido, ROTULO_PAPEL } from '@/lib/papeis'
import { PAGO, PREVISTO, RECEBIDO, VALOR_FINAL } from '@/modules/relatorios/domain/cenario'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import { ROTULO_STATUS_POST } from '@/modules/cronograma/schema'
import {
  ROTULO_FORMA_PAGAMENTO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_TIPO_VALOR,
} from '@/modules/custos/schema'
import { ROTULO_NATUREZA, ROTULO_USO } from '@/modules/categorias/schema'
import { ROTULO_TIPO_CANAL } from '@/modules/canais/schema'
import { ROTULO_TIPO } from '@/modules/pessoas/schema'
import {
  ROTULO_GRUPO,
  ROTULO_MOVIMENTO,
  ROTULO_UNIDADE,
  type Unidade,
} from '@/modules/estoque/schema'
import { ROTULO_AJUSTE, ROTULO_FUSO, ROTULO_PAPEL_NO_EVENTO } from '@/modules/organizacao/schema'
import type { AcaoRegistrada } from '../schema'

/** O mínimo de uma linha do registro que a descrição precisa. */
export interface RegistroParaDescrever {
  tabela: string
  acao: AcaoRegistrada
  rotulo: string | null
  antes: Record<string, unknown> | null
  depois: Record<string, unknown> | null
}

export interface Mudanca {
  campo: string
  /** null na criação; na exclusão, o valor que a linha tinha. */
  antes: string | null
  depois: string | null
}

export interface Descricao {
  /** "alterou o custo", "removeu da equipe" */
  frase: string
  /** O nome da coisa: "Som e luz". null quando não há (perfil da organização). */
  alvo: string | null
  mudancas: Mudanca[]
}

/** Artigo e nome de cada tabela, para a frase. */
const COISA: Record<string, string> = {
  evento: 'o evento',
  custo_evento: 'o custo',
  receita_evento: 'a receita',
  categoria: 'a categoria',
  pessoa: 'a pessoa',
  local: 'o local',
  canal_post: 'o canal',
  campanha: 'a campanha',
  post_planejado: 'o post',
  custo_recorrente: 'a conta fixa',
  item_estoque: 'o item de estoque',
  movimento_estoque: 'o estoque de',
  pagamento: 'o pagamento de',
}

const VERBO: Record<AcaoRegistrada, string> = {
  criou: 'criou',
  alterou: 'alterou',
  excluiu: 'excluiu',
}

/** Rótulo de campo que vale em qualquer tabela. */
const CAMPO: Record<string, string> = {
  nome: 'Nome',
  descricao: 'Descrição',
  valor_orcado_centavos: PREVISTO,
  valor_previsto_centavos: PREVISTO,
  valor_pago_centavos: PAGO,
  valor_centavos: 'Valor',
  valor_padrao_centavos: 'Valor padrão',
  status: 'Situação',
  status_pagamento: 'Pagamento',
  data_vencimento: 'Vencimento',
  data_pagamento: 'Data do pagamento',
  forma_pagamento: 'Forma de pagamento',
  comprovante_nome: 'Comprovante',
  tipo_valor: 'Tipo de valor',
  percentual: 'Percentual',
  categoria_id: 'Categoria',
  pessoa_id: 'Pessoa',
  local_id: 'Local',
  canal_id: 'Canal',
  data_inicio: 'Início',
  data_fim: 'Fim',
  capacidade: 'Capacidade',
  publico_pagante: 'Pagantes',
  publico_cortesia: 'Cortesias',
  observacoes: 'Observações',
  observacao: 'Observação',
  capa_url: 'Foto do cartaz',
  logo_url: 'Logo',
  arquivado_em: 'Arquivado',
  cor: 'Cor',
  comprador: 'Comprador',
  tipos: 'Tipos',
  telefone: 'Telefone',
  email: 'E-mail',
  instagram: 'Instagram',
  chave_pix: 'Chave Pix',
  ativo: 'Ativo',
  eh_bilheteria: 'Bilheteria',
  uso: 'Uso',
  natureza: 'Natureza',
  endereco: 'Endereço',
  tipo: 'Tipo',
  percentual_taxa: 'Taxa',
  // Desde a migration 0016, em pontos-base. As chaves antigas acima ficam para
  // o histórico gravado antes dela.
  percentual_bps: 'Percentual',
  taxa_bps: 'Taxa',
  grupo: 'Grupo',
  unidade: 'Unidade',
  custo_referencia_centavos: 'Preço de referência',
  estoque_minimo: 'Estoque mínimo',
  quantidade: 'Quantidade',
  dia: 'Dia',
  forma: 'Forma de pagamento',
  competencia: 'Mês',
  quita: 'Encerrou a conta',
  pagar_desde: 'Cobrar a partir de',
  recebe_em: 'Previsão de recebimento',
  recebido_em: 'Caiu em',
  titulo: 'Título',
  data_hora: 'Data e hora',
  dia_vencimento: 'Dia do vencimento',
  vigencia_inicio: 'Início da vigência',
  vigencia_fim: 'Fim da vigência',
  nome_fantasia: 'Nome fantasia',
  timezone: 'Fuso horário',
  onboarding_em: 'Perguntas iniciais',
  role: 'Papel',
  papel: 'Acesso',
}

/**
 * Campos que não se mostram: chave técnica, o que nada lê
 * (`percentual_imposto`, DESAFIOS e CLAUDE.md seção 9) e a URL do comprovante,
 * que é sempre nula — upload está fora do escopo.
 */
const ESCONDIDOS = new Set([
  'id',
  'evento_id',
  'campanha_id',
  'item_id',
  'custo_evento_id',
  'custo_recorrente_id',
  'comprovante_url',
  'percentual_imposto',
  'organization_id',
  'user_id',
  'created_at',
  'usuario_id',
])

/** Campos com ID de cadastro: o nome vem de `nomes`, resolvido no service. */
const POR_ID = new Set(['categoria_id', 'pessoa_id', 'local_id', 'canal_id'])

/** Instantes (timestamptz) contra dias civis (date, 'AAAA-MM-DD'). */
const INSTANTES = new Set(['data_hora', 'arquivado_em', 'onboarding_em'])

const LIMITE_DE_TEXTO = 80

/**
 * Os ajustes de tela moram em `perfil_organizacao` em snake_case
 * (`mostrar_contas_a_pagar`), e o rótulo deles no contrato da organização, em
 * camelCase. A conversão é mecânica; a lista fechada de `NOMES_DE_AJUSTE`
 * garante que coluna que não é ajuste não vire um por acaso.
 */
function ajusteDaColuna(campo: string): NomeDeAjuste | null {
  const camel = campo.replace(/_([a-z])/g, (_, letra: string) => letra.toUpperCase())
  return (NOMES_DE_AJUSTE as ReadonlyArray<string>).includes(camel) ? (camel as NomeDeAjuste) : null
}

/** "Valor final" num custo, "Recebido" numa receita: a mesma coluna, dois verbos. */
function rotuloDoCampo(tabela: string, campo: string): string {
  if (campo === 'valor_realizado_centavos') {
    return tabela === 'receita_evento' ? RECEBIDO : VALOR_FINAL
  }
  const ajuste = ajusteDaColuna(campo)
  if (ajuste) return ROTULO_AJUSTE[ajuste].titulo
  return CAMPO[campo] ?? campo
}

function deMapa(mapa: Record<string, string>, valor: unknown): string {
  return typeof valor === 'string' ? (mapa[valor] ?? valor) : String(valor)
}

export interface OpcoesDeFormato {
  timezone: string
  nomes: Record<string, string>
}

/** Um valor cru do jsonb, escrito para gente. */
export function formatarValor(
  tabela: string,
  campo: string,
  valor: unknown,
  opcoes: OpcoesDeFormato,
): string {
  if (valor === null || valor === undefined || valor === '') return '—'

  if (campo.endsWith('_centavos')) {
    return typeof valor === 'number' ? formatarBRL(valor) : String(valor)
  }
  // Colunas novas (0016): pontos-base inteiros, 1000 = 10%.
  if (campo.endsWith('_bps')) {
    return typeof valor === 'number' ? formatarPercentual(valor) : String(valor)
  }
  // Colunas antigas, no histórico de antes da 0016: numeric(5,2), 10.00 = 10%.
  if (campo === 'percentual' || campo === 'percentual_taxa') {
    return formatarPercentual(bpsDePercentual(valor as string | number))
  }
  if (POR_ID.has(campo)) {
    return typeof valor === 'string' ? (opcoes.nomes[valor] ?? 'item excluído') : '—'
  }
  if (ajusteDaColuna(campo)) return valor === true ? 'Ligado' : 'Desligado'
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'

  if (campo === 'status') {
    return tabela === 'post_planejado'
      ? deMapa(ROTULO_STATUS_POST, valor)
      : deMapa(ROTULO_STATUS, valor)
  }
  if (campo === 'status_pagamento') return deMapa(ROTULO_STATUS_PAGAMENTO, valor)
  if (campo === 'tipo_valor') return deMapa(ROTULO_TIPO_VALOR, valor)
  if (campo === 'forma_pagamento' || campo === 'forma') return deMapa(ROTULO_FORMA_PAGAMENTO, valor)
  if (campo === 'natureza') return deMapa(ROTULO_NATUREZA, valor)
  if (campo === 'uso') return deMapa(ROTULO_USO, valor)
  if (campo === 'tipo') {
    return deMapa(tabela === 'movimento_estoque' ? ROTULO_MOVIMENTO : ROTULO_TIPO_CANAL, valor)
  }
  if (campo === 'grupo') return deMapa(ROTULO_GRUPO, valor)
  if (campo === 'unidade' && typeof valor === 'string' && valor in ROTULO_UNIDADE) {
    return ROTULO_UNIDADE[valor as Unidade].um
  }
  if (campo === 'timezone') return deMapa(ROTULO_FUSO, valor)
  if (campo === 'role') {
    return typeof valor === 'string' && ehPapelValido(valor) ? ROTULO_PAPEL[valor] : String(valor)
  }
  if (campo === 'tipos' && Array.isArray(valor)) {
    return valor.map((tipo) => deMapa(ROTULO_TIPO, tipo)).join(', ') || '—'
  }
  if (campo === 'cor') return ROTULO_DA_COR[corDeIdentidade(String(valor), '')]
  if (campo === 'capa_url' || campo === 'logo_url') return 'Nova imagem'
  if (campo === 'papel') return deMapa(ROTULO_PAPEL_NO_EVENTO, valor)

  if (typeof valor === 'string') {
    // `data_inicio` é instante no evento e dia civil na campanha: decide pelo formato.
    if (INSTANTES.has(campo) || (campo.startsWith('data_') && valor.length > 10)) {
      const instante = new Date(valor)
      if (!Number.isNaN(instante.getTime())) return formatarDataHora(instante, opcoes.timezone)
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return formatarData(valor)
    return valor.length > LIMITE_DE_TEXTO ? `${valor.slice(0, LIMITE_DE_TEXTO - 1)}…` : valor
  }
  return String(valor)
}

/**
 * Na criação e na exclusão, a linha inteira está no registro — mostrar todos os
 * campos de um custo seria uma ficha, não uma linha de histórico. Fica o que
 * responde "de quanto era?": o dinheiro, e a data no caso do evento.
 */
function camposDeResumo(tabela: string, linha: Record<string, unknown>): string[] {
  const campos = Object.keys(linha).filter(
    (campo) => campo.endsWith('_centavos') && linha[campo] !== null,
  )
  if (tabela === 'evento' && linha.data_inicio) campos.unshift('data_inicio')
  if (tabela === 'member' && linha.role) campos.push('role')
  if (tabela === 'invitation' && linha.role) campos.push('role')
  if (tabela === 'acesso_a_evento' && linha.papel) campos.push('papel')
  if (tabela === 'movimento_estoque') campos.push('tipo', 'quantidade')
  return campos
}

function saiuSozinho(registro: RegistroParaDescrever): boolean {
  return registro.tabela === 'member' && registro.acao === 'excluiu' && registro.antes?.saiu === true
}

function fraseDaEquipe(registro: RegistroParaDescrever): string {
  if (registro.tabela === 'invitation') {
    return registro.acao === 'excluiu' ? 'cancelou o convite de' : 'convidou'
  }
  // Quem entra é quem age: o membro nasce quando a própria pessoa aceita o convite.
  if (registro.acao === 'criou') return 'entrou na equipe'
  // Saída pela própria pessoa (lib/sair-da-organizacao.ts): quem age é quem sai.
  if (registro.acao === 'excluiu') return saiuSozinho(registro) ? 'saiu da equipe' : 'tirou o acesso de'
  return 'mudou o papel de'
}

/**
 * Acesso por evento (src/db/sql/acesso.sql). O alvo é a PESSOA — o gatilho grava
 * o nome dela no rótulo —, e o evento vem ao lado, como em qualquer linha.
 */
function fraseDoAcesso(registro: RegistroParaDescrever): string {
  if (registro.tabela === 'membro_restrito') {
    return registro.acao === 'excluiu'
      ? 'liberou todos os eventos para'
      : 'limitou a eventos escolhidos o acesso de'
  }
  if (registro.acao === 'criou') return 'liberou o evento para'
  if (registro.acao === 'excluiu') return 'tirou do evento'
  return 'mudou o acesso ao evento de'
}

export function descrever(registro: RegistroParaDescrever, opcoes: OpcoesDeFormato): Descricao {
  const { tabela, acao } = registro
  const ehEquipe = tabela === 'member' || tabela === 'invitation'

  let frase: string
  if (ehEquipe) frase = fraseDaEquipe(registro)
  else if (tabela === 'acesso_a_evento' || tabela === 'membro_restrito') frase = fraseDoAcesso(registro)
  else if (tabela === 'perfil_organizacao') frase = 'alterou os ajustes da organização'
  else frase = `${VERBO[acao]} ${COISA[tabela] ?? 'um registro'}`

  const mudancas: Mudanca[] = []
  if (acao === 'alterou') {
    const antes = registro.antes ?? {}
    const depois = registro.depois ?? {}
    for (const campo of Object.keys(depois)) {
      if (ESCONDIDOS.has(campo)) continue
      mudancas.push({
        campo: rotuloDoCampo(tabela, campo),
        antes: formatarValor(tabela, campo, antes[campo], opcoes),
        depois: formatarValor(tabela, campo, depois[campo], opcoes),
      })
    }
  } else {
    const linha = (acao === 'criou' ? registro.depois : registro.antes) ?? {}
    for (const campo of camposDeResumo(tabela, linha)) {
      const valor = formatarValor(tabela, campo, linha[campo], opcoes)
      mudancas.push({
        campo: rotuloDoCampo(tabela, campo),
        antes: acao === 'excluiu' ? valor : null,
        depois: acao === 'criou' ? valor : null,
      })
    }
  }

  // Entrar e sair por conta própria não têm alvo: a frase já é sobre quem agiu.
  const semAlvo = (tabela === 'member' && acao === 'criou') || saiuSozinho(registro)
  return { frase, alvo: semAlvo ? null : registro.rotulo, mudancas }
}

/** "Sistema" quando ninguém agiu (seed, script); "Pessoa removida" se a conta sumiu. */
export function nomeDoAutor(usuarioId: string | null, usuarioNome: string | null): string {
  if (usuarioNome) return usuarioNome
  return usuarioId ? 'Pessoa removida' : 'Sistema'
}

/**
 * Agrupa o que aconteceu na mesma transação. Os itens chegam do mais novo para
 * o mais antigo; o grupo preserva essa ordem. O PRINCIPAL é o que dá nome à
 * ação: duplicar um evento cria o evento e trinta custos, e quem lê quer ver
 * "criou o evento", com "e mais 30 alterações" embaixo.
 */
export function agruparPorTransacao<T extends { transacao: number; tabela: string; acao: string }>(
  itens: T[],
): Array<{ principal: T; junto: T[] }> {
  const grupos: Array<{ principal: T; junto: T[] }> = []
  let atual: T[] = []

  const fechar = () => {
    if (atual.length === 0) return
    const indice = Math.max(
      0,
      atual.findIndex((item) => item.tabela === 'evento' && item.acao !== 'alterou'),
    )
    const principal = atual[indice] as T
    grupos.push({ principal, junto: atual.filter((_, i) => i !== indice) })
    atual = []
  }

  for (const item of itens) {
    if (atual.length > 0 && atual[0]?.transacao !== item.transacao) fechar()
    atual.push(item)
  }
  fechar()
  return grupos
}
