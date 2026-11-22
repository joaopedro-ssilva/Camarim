import { z } from 'zod'

/**
 * Contratos da organização.
 *
 * O fuso é lista FECHADA dos fusos do Brasil, e não campo livre: ele decide em
 * que dia uma festa que vira a madrugada é contada (lib/dates.ts), e um fuso
 * digitado errado desloca o mês inteiro sem ninguém perceber.
 */
export const FUSOS_HORARIOS = [
  'America/Sao_Paulo',
  'America/Bahia',
  'America/Fortaleza',
  'America/Recife',
  'America/Belem',
  'America/Manaus',
  'America/Cuiaba',
  'America/Porto_Velho',
  'America/Rio_Branco',
  'America/Noronha',
] as const

export type FusoHorario = (typeof FUSOS_HORARIOS)[number]

export const ROTULO_FUSO: Record<FusoHorario, string> = {
  'America/Sao_Paulo': 'São Paulo (UTC−3)',
  'America/Bahia': 'Salvador (UTC−3)',
  'America/Fortaleza': 'Fortaleza (UTC−3)',
  'America/Recife': 'Recife (UTC−3)',
  'America/Belem': 'Belém (UTC−3)',
  'America/Manaus': 'Manaus (UTC−4)',
  'America/Cuiaba': 'Cuiabá (UTC−4)',
  'America/Porto_Velho': 'Porto Velho (UTC−4)',
  'America/Rio_Branco': 'Rio Branco (UTC−5)',
  'America/Noronha': 'Fernando de Noronha (UTC−2)',
}

/** Rótulo curto para a pílula do cabeçalho: "São Paulo · UTC−3". */
export function rotuloCurtoDoFuso(fuso: string): string {
  const rotulo = ROTULO_FUSO[fuso as FusoHorario]
  if (!rotulo) return fuso
  return rotulo.replace(/ \((UTC[^)]*)\)$/, ' · $1')
}

export const atualizarDadosDaOrganizacao = z.object({
  nome: z.string().trim().min(1, 'dê um nome à organização').max(80, 'no máximo 80 caracteres'),
  nomeFantasia: z
    .string()
    .trim()
    .max(40, 'no máximo 40 caracteres')
    .nullish()
    .transform((valor) => (valor ? valor : null)),
  timezone: z.enum(FUSOS_HORARIOS, 'escolha um fuso horário'),
})

export type EntradaAtualizarDadosDaOrganizacao = z.input<typeof atualizarDadosDaOrganizacao>

/* ------------------------------------------------------------------------ */
/* Ajustes de tela                                                          */
/* ------------------------------------------------------------------------ */

/**
 * Os ajustes que esta organizacao escolheu, e o que cada um esconde.
 *
 * A FORMA deles (os nomes, o tipo, o padrao) mora em `lib/ajustes.ts`, porque
 * `lib/tenant.ts` precisa dela e `lib/` nao pode importar modulo. Aqui fica o
 * que e de dominio: como a tela de Configuracoes apresenta cada um, e o
 * contrato de entrada.
 *
 * Reexportados para quem le os ajustes nao ter de saber que a forma esta no
 * outro lado da fronteira.
 */
import { NOMES_DE_AJUSTE, type NomeDeAjuste } from '@/lib/ajustes'

export {
  AJUSTES_PADRAO,
  NOMES_DE_AJUSTE,
  ajustesDaLinha,
  type AjustesDeTela,
  type NomeDeAjuste,
} from '@/lib/ajustes'

/**
 * Como Configuracoes apresenta cada ajuste.
 *
 * `consequencia` nao e texto de ajuda: e o que a tela PERDE ao desligar. Um
 * interruptor que nao diz o que esconde nao se mexe, e o nosso esconde abas
 * inteiras.
 */
export const ROTULO_AJUSTE: Record<
  NomeDeAjuste,
  { titulo: string; consequencia: string }
> = {
  usarOrcamento: {
    titulo: 'Planejar orçamento antes',
    consequencia:
      'Ligado, cada custo tem previsto e valor final, e o sistema compara os dois. Desligado, tem um valor só — e os resumos somam esse valor único. Nada se apaga: religar devolve os dois números.',
  },
  mostrarContasAPagar: {
    titulo: 'Controlar vencimento',
    consequencia:
      'Esconde a fila de pagamento da barra lateral, a aba do evento e o indicador do Início. Desligue se você paga na hora e não acompanha prazo.',
  },
  mostrarDivulgacao: {
    titulo: 'Cronograma de divulgação',
    consequencia:
      'Esconde a aba Divulgação do evento. Os posts já escritos ficam guardados.',
  },
  mostrarVendasExternas: {
    titulo: 'Vendas externas',
    consequencia:
      'Esconde a aba de camarote e pacote com nome do comprador. O dinheiro continua em Receitas, que é o mesmo dado, e o nome do comprador aparece na linha.',
  },
  mostrarPontoDeEquilibrio: {
    titulo: 'Ponto de equilíbrio',
    consequencia:
      'Esconde a aba que calcula quantos pagantes zeram a festa, e com ela a capacidade do evento. Desligue se você não vende ingresso.',
  },
  mostrarComparativo: {
    titulo: 'Comparativo entre festas',
    consequencia:
      'Esconde a tela que põe todas as edições lado a lado. Rende pouco para quem faz um ou dois eventos por ano.',
  },
  mostrarMensal: {
    titulo: 'Custo fixo mensal',
    consequencia:
      'Esconde a tela Mensal e os custos recorrentes — aluguel, contador, salário. Desligue se você não tem custo que corre fora das festas.',
  },
  mostrarEstoque: {
    titulo: 'Estoque',
    consequencia:
      'Esconde a tela Estoque e a folha de sobras do evento. Desligue se não guarda bebida de uma festa para a outra. O que foi lançado fica guardado.',
  },
  mostrarPessoaNoCusto: {
    titulo: 'Pessoa na linha de custo',
    consequencia:
      'Esconde a coluna Pessoa da grade de custos. Ela se preenche em cachê de DJ e de equipe, e fica vazia em bebida, estrutura e taxas.',
  },
}

export const atualizarAjustes = z.object(
  Object.fromEntries(NOMES_DE_AJUSTE.map((nome) => [nome, z.boolean()])) as Record<
    NomeDeAjuste,
    z.ZodBoolean
  >,
)

export type EntradaAtualizarAjustes = z.infer<typeof atualizarAjustes>

/**
 * ACESSO de um membro (src/db/sql/acesso.sql). Na tela é uma escolha só, com
 * três respostas; por baixo, as duas primeiras são o papel da organização e a
 * terceira é a restrição a eventos escolhidos (com papel `member` por baixo,
 * o menor: se a restrição cair, a pessoa cai em "só vê", nunca em "edita tudo").
 */
export const MODOS_DE_ACESSO = ['admin', 'member', 'por_evento'] as const
export type ModoDeAcesso = (typeof MODOS_DE_ACESSO)[number]

export const ROTULO_MODO_DE_ACESSO: Record<ModoDeAcesso, string> = {
  admin: 'Gestor',
  member: 'Visualizador',
  por_evento: 'Por evento',
}

export const DESCRICAO_MODO_DE_ACESSO: Record<ModoDeAcesso, string> = {
  admin: 'Cria e edita eventos, custos, receitas e cadastros',
  member: 'Vê todos os eventos, sem editar',
  por_evento: 'Vê só os eventos que você escolher',
}

export const definirModoDeAcesso = z.object({ acesso: z.enum(MODOS_DE_ACESSO) })
export type EntradaDefinirModoDeAcesso = z.input<typeof definirModoDeAcesso>

export const PAPEIS_NO_EVENTO = ['editor', 'leitor'] as const
export type PapelNoEvento = (typeof PAPEIS_NO_EVENTO)[number]

export const ROTULO_PAPEL_NO_EVENTO: Record<PapelNoEvento, string> = {
  editor: 'Editor',
  leitor: 'Visualizador',
}

/** `null` tira o acesso ao evento. */
export const definirAcessoAoEvento = z.object({ papel: z.enum(PAPEIS_NO_EVENTO).nullable() })
export type EntradaDefinirAcessoAoEvento = z.input<typeof definirAcessoAoEvento>

/** Id que chega pela URL. Sem isto, um id torto vira erro 500 do banco, e não 422. */
export const idDaUrl = z.string().uuid('id inválido')
