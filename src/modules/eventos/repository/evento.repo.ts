/**
 * Único lugar do módulo que fala Drizzle. `organizacaoId` primeiro, sempre.
 *
 * O que este arquivo NÃO faz: calcular resultado, margem ou ticket médio. Ele
 * devolve as linhas cruas e o cálculo acontece nas funções puras de
 * relatorios/domain. Fórmula duplicada entre SQL e TypeScript é como um
 * relatório passa a discordar de outro na mesma tela.
 */
import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, sql, type SQL } from 'drizzle-orm'
import type { Executor } from '@/db/escopo'
import {
  campanha,
  categoria,
  custoEvento,
  evento,
  local,
  postPlanejado,
  receitaEvento,
} from '@/db/schema'
import type { StatusEvento } from '../schema'
import type { EventoBase } from '../types'

const colunasEvento = {
  id: evento.id,
  nome: evento.nome,
  localId: evento.localId,
  /*
   * O NOME do local vem junto, por join.
   *
   * A tela precisa dele em toda lista de evento, e sem isto ela teria de buscar
   * o cadastro de locais em separado e casar no cliente — uma segunda ida ao
   * servidor para mostrar uma palavra. `leftJoin` e não `innerJoin`: evento sem
   * local é válido (a casa ainda não foi definida), e um innerJoin sumiria com
   * ele da lista sem avisar.
   */
  localNome: local.nome,
  cor: evento.cor,
  dataInicio: evento.dataInicio,
  dataFim: evento.dataFim,
  capacidade: evento.capacidade,
  status: evento.status,
  publicoPagante: evento.publicoPagante,
  publicoCortesia: evento.publicoCortesia,
  observacoes: evento.observacoes,
  capaUrl: evento.capaUrl,
  arquivadoEm: evento.arquivadoEm,
}

type LinhaEvento = {
  id: string
  nome: string
  localId: string | null
  localNome: string | null
  cor: string | null
  dataInicio: Date
  dataFim: Date
  capacidade: number | null
  status: StatusEvento
  publicoPagante: number | null
  publicoCortesia: number | null
  observacoes: string | null
  capaUrl: string | null
  arquivadoEm: Date | null
}

function paraEventoBase(linha: LinhaEvento): EventoBase {
  return {
    id: linha.id,
    nome: linha.nome,
    localId: linha.localId,
    localNome: linha.localNome,
    cor: linha.cor,
    dataInicio: linha.dataInicio,
    dataFim: linha.dataFim,
    capacidade: linha.capacidade,
    status: linha.status,
    publicoPagante: linha.publicoPagante,
    publicoCortesia: linha.publicoCortesia,
    observacoes: linha.observacoes,
    capaUrl: linha.capaUrl,
    arquivado: linha.arquivadoEm !== null,
  }
}

export interface FiltroListagem {
  status?: StatusEvento | undefined
  /** Instantes UTC já convertidos do dia civil pela camada de service. */
  de?: Date | undefined
  ate?: Date | undefined
  busca?: string | undefined
  incluirArquivados?: boolean | undefined
  limite?: number | undefined
}

function condicoesDaListagem(organizacaoId: string, filtro: FiltroListagem): SQL[] {
  const condicoes: SQL[] = [eq(evento.organizacaoId, organizacaoId)]
  if (!filtro.incluirArquivados) condicoes.push(isNull(evento.arquivadoEm))
  if (filtro.status) condicoes.push(eq(evento.status, filtro.status))
  if (filtro.de) condicoes.push(gte(evento.dataInicio, filtro.de))
  if (filtro.ate) condicoes.push(lt(evento.dataInicio, filtro.ate))
  if (filtro.busca) condicoes.push(ilike(evento.nome, `%${filtro.busca}%`))
  return condicoes
}

export async function listar(
  organizacaoId: string,
  executor: Executor,
  filtro: FiltroListagem = {},
): Promise<EventoBase[]> {
  const consulta = executor
    .select(colunasEvento)
    .from(evento)
    .leftJoin(local, eq(local.id, evento.localId))
    .where(and(...condicoesDaListagem(organizacaoId, filtro)))
    .orderBy(desc(evento.dataInicio))
    .$dynamic()

  const linhas = await (filtro.limite ? consulta.limit(filtro.limite) : consulta)
  return linhas.map(paraEventoBase)
}

/** Próximos eventos a partir de um instante. Usado pelo dashboard. */
export async function proximos(
  organizacaoId: string,
  executor: Executor,
  apartirDe: Date,
  limite: number,
): Promise<EventoBase[]> {
  const linhas = await executor
    .select(colunasEvento)
    .from(evento)
    .leftJoin(local, eq(local.id, evento.localId))
    .where(
      and(
        eq(evento.organizacaoId, organizacaoId),
        isNull(evento.arquivadoEm),
        gte(evento.dataInicio, apartirDe),
        sql`${evento.status} <> 'cancelado'`,
      ),
    )
    .orderBy(asc(evento.dataInicio))
    .limit(limite)
  return linhas.map(paraEventoBase)
}

export async function porId(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<EventoBase | null> {
  const linhas = await executor
    .select(colunasEvento)
    .from(evento)
    .leftJoin(local, eq(local.id, evento.localId))
    .where(and(eq(evento.organizacaoId, organizacaoId), eq(evento.id, id)))
    .limit(1)
  const linha = linhas[0]
  return linha ? paraEventoBase(linha) : null
}

/**
 * As linhas de custo e receita dos eventos pedidos, no formato mínimo que os
 * cálculos precisam.
 *
 * Por que carregar linha em vez de somar no SQL: custo percentual é arredondado
 * POR LINHA, e `Σ round(base × pᵢ)` não é igual a `round(base × Σpᵢ)`. Somar no
 * banco faria a lista de eventos discordar da tela do evento em alguns
 * centavos — que num produto financeiro é o bastante para o usuário parar de
 * confiar. Com uma fórmula só, em `relatorios/domain`, isso não pode acontecer.
 *
 * O volume justifica: uma casa que faz festa toda semana produz ~52 eventos por
 * ano, com dezenas de linhas cada. São milhares de linhas no total, não milhões,
 * e a listagem quase sempre vem filtrada por período.
 */
export interface LinhasDoEvento {
  custos: Array<{
    eventoId: string
    tipoValor: 'fixo' | 'percentual'
    valorOrcadoCentavos: number
    percentualBps: number
    valorRealizadoCentavos: number | null
    statusPagamento: 'pendente' | 'pago'
    valorPagoCentavos: number | null
  }>
  receitas: Array<{
    eventoId: string
    ehBilheteria: boolean
    valorPrevistoCentavos: number
    valorRealizadoCentavos: number | null
  }>
}

export async function linhasDosEventos(
  organizacaoId: string,
  executor: Executor,
  eventoIds: string[],
): Promise<LinhasDoEvento> {
  if (eventoIds.length === 0) return { custos: [], receitas: [] }

  const [custos, receitas] = await Promise.all([
    executor
      .select({
        eventoId: custoEvento.eventoId,
        tipoValor: custoEvento.tipoValor,
        valorOrcadoCentavos: custoEvento.valorOrcadoCentavos,
        percentualBps: custoEvento.percentualBps,
        valorRealizadoCentavos: custoEvento.valorRealizadoCentavos,
        statusPagamento: custoEvento.statusPagamento,
        valorPagoCentavos: custoEvento.valorPagoCentavos,
      })
      .from(custoEvento)
      .where(
        and(
          eq(custoEvento.organizacaoId, organizacaoId),
          inArray(custoEvento.eventoId, eventoIds),
        ),
      ),
    executor
      .select({
        eventoId: receitaEvento.eventoId,
        ehBilheteria: categoria.ehBilheteria,
        valorPrevistoCentavos: receitaEvento.valorPrevistoCentavos,
        valorRealizadoCentavos: receitaEvento.valorRealizadoCentavos,
      })
      .from(receitaEvento)
      // O join passou a ser necessário: a marca de bilheteria mora na
      // categoria, não na linha. `innerJoin` e não `leftJoin` porque
      // `categoria_id` é NOT NULL — receita sem categoria não existe, e um
      // leftJoin daria `null` num boolean e esconderia dado corrompido.
      .innerJoin(categoria, eq(categoria.id, receitaEvento.categoriaId))
      .where(
        and(
          eq(receitaEvento.organizacaoId, organizacaoId),
          inArray(receitaEvento.eventoId, eventoIds),
        ),
      ),
  ])

  return { custos, receitas }
}

export interface DadosEvento {
  nome: string
  cor?: string | null
  localId?: string | null
  dataInicio: Date
  dataFim: Date
  capacidade: number | null
  status?: StatusEvento
  publicoPagante?: number | null
  publicoCortesia?: number | null
  observacoes?: string | null
  /** Foto do cartaz no armazenamento (lib/armazenamento.ts). */
  capaUrl?: string | null
}

export async function inserir(
  organizacaoId: string,
  executor: Executor,
  dados: DadosEvento & { criadoPor: string },
): Promise<string> {
  const linhas = await executor
    .insert(evento)
    .values({
      organizacaoId,
      nome: dados.nome,
      cor: dados.cor ?? null,
      localId: dados.localId ?? null,
      dataInicio: dados.dataInicio,
      dataFim: dados.dataFim,
      capacidade: dados.capacidade,
      ...(dados.status && { status: dados.status }),
      observacoes: dados.observacoes ?? null,
      criadoPor: dados.criadoPor,
      atualizadoPor: dados.criadoPor,
    })
    .returning({ id: evento.id })
  const criado = linhas[0]
  if (!criado) throw new Error('insert de evento não devolveu id')
  return criado.id
}

export async function atualizar(
  organizacaoId: string,
  executor: Executor,
  id: string,
  dados: Partial<DadosEvento> & { atualizadoPor: string; arquivadoEm?: Date | null },
): Promise<boolean> {
  const { atualizadoPor, ...campos } = dados
  const alteracoes: Record<string, unknown> = { atualizadoPor }
  for (const [chave, valor] of Object.entries(campos)) {
    if (valor !== undefined) alteracoes[chave] = valor
  }

  const linhas = await executor
    .update(evento)
    .set(alteracoes)
    .where(and(eq(evento.organizacaoId, organizacaoId), eq(evento.id, id)))
    .returning({ id: evento.id })
  return linhas.length > 0
}

export async function excluir(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<boolean> {
  const linhas = await executor
    .delete(evento)
    .where(and(eq(evento.organizacaoId, organizacaoId), eq(evento.id, id)))
    .returning({ id: evento.id })
  return linhas.length > 0
}

/**
 * Copia todas as linhas de custo do evento de origem para o novo, com os
 * valores ORÇADOS e zerando o realizado, o status de pagamento e as datas de
 * pagamento (seção 8). Um único INSERT ... SELECT: é o que faz a duplicação
 * ser instantânea mesmo com quarenta linhas de custo.
 *
 * O VENCIMENTO vai junto, deslocado pelos mesmos dias da festa: "paga o DJ na
 * segunda depois" continua valendo na edição seguinte. Sem ele, toda conta da
 * cópia caía em "Sem vencimento" e a fila perdia a ordem de urgência.
 */
export async function copiarCustos(
  organizacaoId: string,
  executor: Executor,
  origemId: string,
  destinoId: string,
  usuarioId: string,
  deslocamentoEmDias = 0,
): Promise<number> {
  const resultado = await executor.execute(sql`
    insert into ${custoEvento} (
      organizacao_id, evento_id, categoria_id, pessoa_id, descricao, tipo_valor,
      valor_orcado_centavos, percentual_bps, valor_realizado_centavos,
      status_pagamento, data_vencimento, data_pagamento, ordem,
      criado_por, atualizado_por
    )
    select
      ${organizacaoId}::uuid, ${destinoId}::uuid, categoria_id, pessoa_id, descricao, tipo_valor,
      valor_orcado_centavos, percentual_bps, null,
      'pendente', data_vencimento + ${deslocamentoEmDias}::int, null, ordem,
      ${usuarioId}::uuid, ${usuarioId}::uuid
    from ${custoEvento}
    where evento_id = ${origemId}::uuid and organizacao_id = ${organizacaoId}::uuid
  `)
  return resultado.rowCount ?? 0
}

/** Idem para receitas: leva o previsto, zera o realizado. */
export async function copiarReceitas(
  organizacaoId: string,
  executor: Executor,
  origemId: string,
  destinoId: string,
  usuarioId: string,
): Promise<number> {
  const resultado = await executor.execute(sql`
    insert into ${receitaEvento} (
      organizacao_id, evento_id, categoria_id, descricao, canal_id,
      valor_previsto_centavos, valor_realizado_centavos, ordem,
      criado_por, atualizado_por
    )
    select
      ${organizacaoId}::uuid, ${destinoId}::uuid, categoria_id, descricao, canal_id,
      valor_previsto_centavos, null, ordem,
      ${usuarioId}::uuid, ${usuarioId}::uuid
    from ${receitaEvento}
    where evento_id = ${origemId}::uuid and organizacao_id = ${organizacaoId}::uuid
  `)
  return resultado.rowCount ?? 0
}

/**
 * Copia a campanha do evento de origem, deslocada em N dias, com os posts.
 *
 * **Por que isto vive aqui e não no módulo de cronograma:** a duplicação tem de
 * ser atômica — "ou nasce o evento inteiro, ou não nasce nada" — e chamar outro
 * service abriria outra transação, em outra conexão do pool. Custos e receitas
 * já são copiados por este mesmo caminho, pelo mesmo motivo. É a única escrita
 * fora do domínio de eventos que este repository faz, e é deliberada.
 *
 * O deslocamento é o MESMO para a janela e para todos os posts, então o ritmo
 * da campanha ("teaser 10 dias antes, lineup 3 dias antes") é preservado — é o
 * que a seção 8 pede ao dizer "deslocando as datas dos posts proporcionalmente".
 *
 * Os posts nascem `planejado`: publicar de novo o que já foi publicado na festa
 * passada seria mentira sobre o estado da campanha nova.
 */
export async function copiarCampanha(
  organizacaoId: string,
  executor: Executor,
  origemId: string,
  destinoId: string,
  deslocamentoEmDias: number,
  usuarioId: string,
): Promise<{ campanhaCopiada: boolean; postsCopiados: number }> {
  const criadas = await executor.execute(sql`
    insert into ${campanha} (
      organizacao_id, evento_id, nome, data_inicio, data_fim, criado_por, atualizado_por
    )
    select
      ${organizacaoId}::uuid, ${destinoId}::uuid, nome,
      data_inicio + ${deslocamentoEmDias}::int, data_fim + ${deslocamentoEmDias}::int,
      ${usuarioId}::uuid, ${usuarioId}::uuid
    from ${campanha}
    where evento_id = ${origemId}::uuid and organizacao_id = ${organizacaoId}::uuid
    returning id
  `)

  const nova = (criadas.rows[0] as { id: string } | undefined)?.id
  if (!nova) return { campanhaCopiada: false, postsCopiados: 0 }

  const posts = await executor.execute(sql`
    insert into ${postPlanejado} (
      organizacao_id, campanha_id, canal_id, data_hora, titulo, observacao,
      status, criado_por, atualizado_por
    )
    select
      ${organizacaoId}::uuid, ${nova}::uuid, p.canal_id,
      p.data_hora + make_interval(days => ${deslocamentoEmDias}::int),
      p.titulo, p.observacao,
      'planejado', ${usuarioId}::uuid, ${usuarioId}::uuid
    from ${postPlanejado} p
    join ${campanha} c on c.id = p.campanha_id
    where c.evento_id = ${origemId}::uuid and p.organizacao_id = ${organizacaoId}::uuid
  `)

  return { campanhaCopiada: true, postsCopiados: posts.rowCount ?? 0 }
}

/**
 * O papel de quem está na transação neste evento, pela MESMA função que as
 * policies usam (src/db/sql/acesso.sql) — a tela e o banco não podem discordar
 * sobre quem edita. 'editor' para quem não está restrito; null se não vê.
 */
export async function papelNoEvento(
  organizacaoId: string,
  executor: Executor,
  id: string,
): Promise<'editor' | 'leitor' | null> {
  const linhas = await executor
    .select({ papel: sql<string | null>`public.papel_no_evento(${evento.id})` })
    .from(evento)
    .where(and(eq(evento.organizacaoId, organizacaoId), eq(evento.id, id)))
    .limit(1)
  const papel = linhas[0]?.papel
  return papel === 'editor' || papel === 'leitor' ? papel : null
}
