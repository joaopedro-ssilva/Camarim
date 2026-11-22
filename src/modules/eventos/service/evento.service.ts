import { comOrg } from '@/db/escopo'
import {
  dataISODeInstante,
  diferencaEmDias,
  localParaUtc,
  somarDias,
  utcParaInputLocal,
  type DataISO,
} from '@/lib/dates'
import { naoEncontrado, regraDeNegocio } from '@/lib/erros'
import { podeExecutar } from '@/lib/papeis'
import { apagarImagem, guardarImagem } from '@/lib/armazenamento'
import { prepararImagem } from '@/lib/imagem'
import { somarLista } from '@/lib/money'
import { contextoComPermissao, getContextoOrg, type ContextoOrg } from '@/lib/tenant'
import {
  calcularCenario,
  receitaDeBilheteria,
  somaDosPercentuais,
  ticketMedio,
  type LinhaDeCusto,
  type LinhaDeReceita,
} from '@/modules/relatorios/domain/calculos'
import { entraNasAgregacoes, nomeConfere, sugerirProximaOcorrencia } from '../domain/evento'
import * as repositorio from '../repository/evento.repo'
import * as servicoDeLocais from '@/modules/locais/service/local.service'
import {
  atualizarEvento,
  criarEvento,
  duplicarEvento,
  excluirEvento,
  filtroEventos,
  type EntradaAtualizarEvento,
  type EntradaCriarEvento,
  type EntradaDuplicarEvento,
  type EntradaExcluirEvento,
} from '../schema'
import type { EventoBase, EventoDetalhado, EventoNaLista } from '../types'

/** Agrupa as linhas por evento e devolve os arrays no formato do domínio. */
function agruparLinhas(linhas: repositorio.LinhasDoEvento) {
  const custos = new Map<string, LinhaDeCusto[]>()
  const receitas = new Map<string, LinhaDeReceita[]>()
  const pendentes = new Map<string, { quantidade: number; centavos: number[] }>()

  for (const linha of linhas.custos) {
    const lista = custos.get(linha.eventoId) ?? []
    lista.push({
      tipoValor: linha.tipoValor,
      valorOrcadoCentavos: linha.valorOrcadoCentavos,
      percentualBps: linha.percentualBps,
      valorRealizadoCentavos: linha.valorRealizadoCentavos,
    })
    custos.set(linha.eventoId, lista)

    if (linha.statusPagamento === 'pendente' && linha.tipoValor === 'fixo') {
      const atual = pendentes.get(linha.eventoId) ?? { quantidade: 0, centavos: [] }
      atual.quantidade += 1
      // Em aberto vale o realizado quando existe; senão, o orçado — menos o
      // que já foi pago em parcial.
      atual.centavos.push(
        Math.max(
          0,
          (linha.valorRealizadoCentavos ?? linha.valorOrcadoCentavos) - (linha.valorPagoCentavos ?? 0),
        ),
      )
      pendentes.set(linha.eventoId, atual)
    } else if (linha.statusPagamento === 'pendente') {
      const atual = pendentes.get(linha.eventoId) ?? { quantidade: 0, centavos: [] }
      atual.quantidade += 1
      pendentes.set(linha.eventoId, atual)
    }
  }

  for (const linha of linhas.receitas) {
    const lista = receitas.get(linha.eventoId) ?? []
    lista.push({
      ehBilheteria: linha.ehBilheteria,
      valorPrevistoCentavos: linha.valorPrevistoCentavos,
      valorRealizadoCentavos: linha.valorRealizadoCentavos,
    })
    receitas.set(linha.eventoId, lista)
  }

  return { custos, receitas, pendentes }
}

function montarEvento(
  base: EventoBase,
  custos: LinhaDeCusto[],
  receitas: LinhaDeReceita[],
  pendentes: { quantidade: number; centavos: number[] } | undefined,
): EventoDetalhado {
  const temRealizado =
    receitas.some((linha) => linha.valorRealizadoCentavos !== null) ||
    custos.some((linha) => linha.tipoValor === 'fixo' && linha.valorRealizadoCentavos !== null)

  // Já era calculada aqui para o ticket médio; agora também sai do módulo, para
  // o comparativo poder somar bilheteria antes de dividir por pagantes.
  const bilheteriaRealizada = receitaDeBilheteria(receitas, 'realizado')

  return {
    ...base,
    orcado: calcularCenario(custos, receitas, 'orcado'),
    realizado: calcularCenario(custos, receitas, 'realizado'),
    ticketMedioCentavos: ticketMedio(bilheteriaRealizada, base.publicoPagante),
    receitaBilheteriaRealizadaCentavos: bilheteriaRealizada,
    publicoTotal: (base.publicoPagante ?? 0) + (base.publicoCortesia ?? 0),
    temRealizado,
    custosPendentes: pendentes?.quantidade ?? 0,
    custosPendentesCentavos: somarLista(pendentes?.centavos ?? []),
    totalDeCustos: custos.length,
    totalDeReceitas: receitas.length,
    receitaBilheteriaPrevistaCentavos: receitaDeBilheteria(receitas, 'orcado'),
    receitaNaoBilheteriaPrevistaCentavos: somarLista(
      receitas.filter((linha) => !linha.ehBilheteria).map((linha) => linha.valorPrevistoCentavos),
    ),
    somaPercentuaisBps: somaDosPercentuais(custos),
  }
}

/**
 * O dia civil do filtro vira instante UTC no fuso da ORGANIZAÇÃO.
 * `ate` é inclusivo para quem lê a tela, então vira exclusivo somando um dia —
 * senão o evento do último dia do período some do relatório.
 */
function janela(contexto: ContextoOrg, de?: string, ate?: string) {
  return {
    ...(de ? { de: localParaUtc(`${de}T00:00:00`, contexto.timezone) } : {}),
    ...(ate
      ? { ate: localParaUtc(`${somarDias(ate as DataISO, 1)}T00:00:00`, contexto.timezone) }
      : {}),
  }
}

async function listarComResultado(
  contexto: ContextoOrg,
  condicoes: repositorio.FiltroListagem,
): Promise<EventoDetalhado[]> {
  return comOrg(contexto, async (tx) => {
    const eventos = await repositorio.listar(contexto.organizacaoId, tx, condicoes)
    const linhas = await repositorio.linhasDosEventos(
      contexto.organizacaoId,
      tx,
      eventos.map((evento) => evento.id),
    )
    const agrupado = agruparLinhas(linhas)
    return eventos.map((base) =>
      montarEvento(
        base,
        agrupado.custos.get(base.id) ?? [],
        agrupado.receitas.get(base.id) ?? [],
        agrupado.pendentes.get(base.id),
      ),
    )
  })
}

export async function listar(filtroBruto: unknown = {}): Promise<EventoNaLista[]> {
  const contexto = await getContextoOrg()
  const filtro = filtroEventos.parse(filtroBruto)

  return listarComResultado(contexto, {
    ...(filtro.status ? { status: filtro.status } : {}),
    ...(filtro.busca ? { busca: filtro.busca } : {}),
    incluirArquivados: filtro.incluirArquivados,
    ...janela(contexto, filtro.de, filtro.ate),
  })
}

export async function obter(id: string): Promise<EventoDetalhado> {
  const contexto = await getContextoOrg()

  return comOrg(contexto, async (tx) => {
    const base = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!base) throw naoEncontrado('evento')

    const linhas = await repositorio.linhasDosEventos(contexto.organizacaoId, tx, [id])
    const agrupado = agruparLinhas(linhas)
    return montarEvento(
      base,
      agrupado.custos.get(id) ?? [],
      agrupado.receitas.get(id) ?? [],
      agrupado.pendentes.get(id),
    )
  })
}

/**
 * Ticket médio real do último evento apurado, para o simulador de ponto de
 * equilíbrio mostrar como referência (seção 8).
 *
 * Chutar um ticket médio no vazio produz simulação inútil. O número da semana
 * passada é o melhor palpite disponível — e é justamente o que o usuário tem na
 * cabeça quando abre a tela.
 *
 * Devolve null quando ainda não há evento apurado: a primeira simulação da vida
 * da organização não tem referência, e inventar uma seria pior.
 */
/**
 * O que ESTA pessoa faz neste evento: 'editor', 'leitor' ou null (não vê).
 *
 * Duas camadas, como o resto: o papel na organização (o Visualizador só lê) e,
 * para quem o dono limitou a eventos escolhidos, o papel naquele evento — lido
 * do banco pela mesma função que as policies usam.
 */
export async function meuPapelNoEvento(id: string): Promise<'editor' | 'leitor' | null> {
  const contexto = await getContextoOrg()
  const noBanco = await comOrg(contexto, (tx) =>
    repositorio.papelNoEvento(contexto.organizacaoId, tx, id),
  )
  if (noBanco === null) return null
  if (!podeExecutar(contexto, 'editar_evento')) return 'leitor'
  return noBanco
}

export async function ticketMedioDeReferencia(
  excluindoEventoId?: string,
): Promise<{ centavos: number; eventoNome: string } | null> {
  const eventos = await listar({ status: 'realizado' })
  const comTicket = eventos.find(
    (evento) => evento.id !== excluindoEventoId && evento.ticketMedioCentavos > 0,
  )
  return comTicket
    ? { centavos: comTicket.ticketMedioCentavos, eventoNome: comTicket.nome }
    : null
}

/**
 * Próximos eventos, para o dashboard.
 *
 * Devolve EventoDetalhado (e não EventoNaLista) porque `montarEvento` já
 * constrói o objeto completo — a anotação anterior escondia campos que existiam
 * em tempo de execução. Correção de tipo, sem mudança de comportamento.
 */
export async function proximos(limite = 5): Promise<EventoDetalhado[]> {
  const contexto = await getContextoOrg()
  return comOrg(contexto, async (tx) => {
    const eventos = await repositorio.proximos(contexto.organizacaoId, tx, new Date(), limite)
    const linhas = await repositorio.linhasDosEventos(
      contexto.organizacaoId,
      tx,
      eventos.map((evento) => evento.id),
    )
    const agrupado = agruparLinhas(linhas)
    return eventos.map((base) =>
      montarEvento(
        base,
        agrupado.custos.get(base.id) ?? [],
        agrupado.receitas.get(base.id) ?? [],
        agrupado.pendentes.get(base.id),
      ),
    )
  })
}

export async function criar(entradaBruta: EntradaCriarEvento): Promise<EventoDetalhado> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = criarEvento.parse(entradaBruta)
  if (entrada.localId) await servicoDeLocais.exigirDaOrganizacao(entrada.localId)

  const id = await comOrg(contexto, (tx) =>
    repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      cor: entrada.cor ?? null,
      localId: entrada.localId,
      // A hora digitada é hora local da organização, não do navegador.
      dataInicio: localParaUtc(entrada.dataInicioLocal, contexto.timezone),
      dataFim: localParaUtc(entrada.dataFimLocal, contexto.timezone),
      capacidade: entrada.capacidade,
      observacoes: entrada.observacoes,
      criadoPor: contexto.usuarioId,
    }),
  )

  return obter(id)
}

export async function atualizar(
  id: string,
  entradaBruta: EntradaAtualizarEvento,
): Promise<EventoDetalhado> {
  // Editar o evento é do evento: o membro restrito que o dono fez editor
  // também pode, e o banco confere (src/db/sql/acesso.sql). Criar, duplicar e
  // arquivar continuam pedindo `editar_dados` — são atos da produtora.
  const contexto = await contextoComPermissao('editar_evento')
  const entrada = atualizarEvento.parse(entradaBruta)
  if (entrada.localId) await servicoDeLocais.exigirDaOrganizacao(entrada.localId)

  await comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('evento')

    // Quando só uma das duas datas vem no PATCH, a outra é a que já está
    // gravada — e a validação de intervalo precisa considerar o par final.
    const inicio = entrada.dataInicioLocal
      ? localParaUtc(entrada.dataInicioLocal, contexto.timezone)
      : atual.dataInicio
    const fim = entrada.dataFimLocal
      ? localParaUtc(entrada.dataFimLocal, contexto.timezone)
      : atual.dataFim
    if (fim <= inicio) {
      throw regraDeNegocio('o fim do evento precisa vir depois do início')
    }

    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      ...(entrada.nome !== undefined && { nome: entrada.nome }),
      ...(entrada.cor !== undefined && { cor: entrada.cor ?? null }),
      ...(entrada.localId !== undefined && { localId: entrada.localId }),
      ...(entrada.dataInicioLocal !== undefined && { dataInicio: inicio }),
      ...(entrada.dataFimLocal !== undefined && { dataFim: fim }),
      ...(entrada.capacidade !== undefined && { capacidade: entrada.capacidade }),
      ...(entrada.status !== undefined && { status: entrada.status }),
      ...(entrada.publicoPagante !== undefined && { publicoPagante: entrada.publicoPagante }),
      ...(entrada.publicoCortesia !== undefined && { publicoCortesia: entrada.publicoCortesia }),
      ...(entrada.observacoes !== undefined && { observacoes: entrada.observacoes }),
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('evento')
  })

  return obter(id)
}

/** Soft delete. O evento some das listas e de toda agregação, mas não do banco. */
export async function arquivar(id: string, arquivar = true): Promise<void> {
  const contexto = await contextoComPermissao('editar_dados')
  await comOrg(contexto, async (tx) => {
    const alterou = await repositorio.atualizar(contexto.organizacaoId, tx, id, {
      arquivadoEm: arquivar ? new Date() : null,
      atualizadoPor: contexto.usuarioId,
    })
    if (!alterou) throw naoEncontrado('evento')
  })
}

/** Os arquivados, para a área de onde se restaura ou se exclui de vez. */
export async function listarArquivados(): Promise<EventoNaLista[]> {
  const eventos = await listar({ incluirArquivados: true })
  return eventos.filter((evento) => evento.arquivado)
}

/**
 * Exclui de vez. É o segundo passo de propósito: só o dono, só evento já
 * arquivado, e digitando o nome. Arquivar continua sendo o gesto do dia a dia,
 * porque se desfaz; este não.
 *
 * Custos, receitas, pagamentos, campanha e posts vão junto, pela cascata. O
 * estoque NÃO: o que a folha da festa moveu aconteceu de verdade, e o `set null`
 * guarda o movimento para o saldo não mudar. O registro de atividade também fica.
 *
 * A foto sai depois do commit: se a exclusão falhar, o cartaz continua inteiro.
 */
export async function excluirDeVez(id: string, entradaBruta: EntradaExcluirEvento): Promise<void> {
  const contexto = await contextoComPermissao('excluir_evento')
  const entrada = excluirEvento.parse(entradaBruta)

  const capaUrl = await comOrg(contexto, async (tx) => {
    const atual = await repositorio.porId(contexto.organizacaoId, tx, id)
    if (!atual) throw naoEncontrado('evento')
    if (!atual.arquivado) throw regraDeNegocio('arquive o evento antes de excluir de vez')
    if (!nomeConfere(entrada.nome, atual.nome)) {
      throw regraDeNegocio('o nome digitado não é o nome do evento')
    }
    const removeu = await repositorio.excluir(contexto.organizacaoId, tx, id)
    if (!removeu) throw naoEncontrado('evento')
    return atual.capaUrl
  })
  await apagarImagem(capaUrl)
}

export interface RascunhoDeDuplicacao {
  nome: string
  cor: string | null
  localId: string | null
  dataInicioLocal: string
  dataFimLocal: string
  capacidade: number | null
  totalDeCustos: number
  totalDeReceitas: number
}

/**
 * Dados para pré-preencher o formulário de duplicação: os campos do evento de
 * origem, com a data sugerida da semana seguinte.
 */
export async function prepararDuplicacao(origemId: string): Promise<RascunhoDeDuplicacao> {
  const contexto = await getContextoOrg()
  const origem = await obter(origemId)

  const inicioLocal = utcParaInputLocal(origem.dataInicio, contexto.timezone)
  const fimLocal = utcParaInputLocal(origem.dataFim, contexto.timezone)
  const sugestao = sugerirProximaOcorrencia(inicioLocal, fimLocal)

  return {
    nome: origem.nome,
    cor: origem.cor,
    localId: origem.localId,
    dataInicioLocal: sugestao.dataInicioLocal,
    dataFimLocal: sugestao.dataFimLocal,
    capacidade: origem.capacidade,
    totalDeCustos: origem.totalDeCustos,
    totalDeReceitas: origem.totalDeReceitas,
  }
}

/**
 * Duplicar evento — a funcionalidade mais importante do produto (seção 8) e a
 * única que a especificação declara não cortável.
 *
 * Copia todas as linhas de custo e receita com os valores orçados e previstos,
 * zera realizados, status de pagamento e datas de pagamento. Tudo numa
 * transação só: ou nasce o evento inteiro, ou não nasce nada.
 */
export async function duplicar(entradaBruta: EntradaDuplicarEvento): Promise<{
  evento: EventoDetalhado
  custosCopiados: number
  receitasCopiadas: number
  campanhaCopiada: boolean
  postsCopiados: number
}> {
  const contexto = await contextoComPermissao('editar_dados')
  const entrada = duplicarEvento.parse(entradaBruta)

  if (entrada.dataFimLocal <= entrada.dataInicioLocal) {
    throw regraDeNegocio('o fim do evento precisa vir depois do início')
  }
  if (entrada.localId) await servicoDeLocais.exigirDaOrganizacao(entrada.localId)

  const resultado = await comOrg(contexto, async (tx) => {
    const origem = await repositorio.porId(contexto.organizacaoId, tx, entrada.origemId)
    if (!origem) throw naoEncontrado('evento de origem')

    const novoId = await repositorio.inserir(contexto.organizacaoId, tx, {
      nome: entrada.nome,
      cor: entrada.cor ?? origem.cor,
      localId: entrada.localId,
      dataInicio: localParaUtc(entrada.dataInicioLocal, contexto.timezone),
      dataFim: localParaUtc(entrada.dataFimLocal, contexto.timezone),
      capacidade: entrada.capacidade,
      // O novo evento nasce planejado, mesmo que a origem já tenha acontecido.
      status: 'planejado',
      observacoes: origem.observacoes,
      criadoPor: contexto.usuarioId,
    })

    /*
     * Vencimentos e campanha vão juntos, deslocados pelos MESMOS dias que
     * separam a festa antiga da nova (seção 8). O deslocamento sai do dia civil
     * de cada evento no fuso da organização — usar a diferença em milissegundos
     * erraria por um dia sempre que a festa antiga e a nova caíssem em lados
     * diferentes de uma mudança de offset.
     */
    const deslocamento = diferencaEmDias(
      dataISODeInstante(origem.dataInicio, contexto.timezone),
      entrada.dataInicioLocal.slice(0, 10) as DataISO,
    )

    // Sequencial, não Promise.all: os dois INSERT ... SELECT rodam na MESMA
    // transação, e uma transação do node-postgres não aceita comando paralelo.
    const custosCopiados = await repositorio.copiarCustos(
      contexto.organizacaoId,
      tx,
      entrada.origemId,
      novoId,
      contexto.usuarioId,
      deslocamento,
    )
    const receitasCopiadas = await repositorio.copiarReceitas(
      contexto.organizacaoId,
      tx,
      entrada.origemId,
      novoId,
      contexto.usuarioId,
    )

    const campanha = await repositorio.copiarCampanha(
      contexto.organizacaoId,
      tx,
      entrada.origemId,
      novoId,
      deslocamento,
      contexto.usuarioId,
    )

    return { novoId, custosCopiados, receitasCopiadas, campanha }
  })

  return {
    evento: await obter(resultado.novoId),
    custosCopiados: resultado.custosCopiados,
    receitasCopiadas: resultado.receitasCopiadas,
    campanhaCopiada: resultado.campanha.campanhaCopiada,
    postsCopiados: resultado.campanha.postsCopiados,
  }
}

/**
 * Eventos que entram numa agregação de período. Cancelado e arquivado ficam
 * fora, conforme a seção 7 — e a decisão mora em `domain`, não aqui.
 */
export async function paraAgregacao(de: string, ate: string): Promise<EventoNaLista[]> {
  const eventos = await listar({ de, ate })
  return eventos.filter((evento) => entraNasAgregacoes(evento))
}

/**
 * Troca a foto do cartaz. Editar o evento basta (`editar_evento`): é conteúdo
 * do evento, e o membro restrito que o dono fez editor também pode — o RLS do
 * UPDATE confere evento a evento (src/db/sql/acesso.sql).
 *
 * A ordem é a que não deixa lixo nem buraco: recomprime, guarda a imagem nova,
 * grava a URL; se a gravação não passar (evento de outro, sem permissão), apaga
 * a imagem que acabou de subir. A antiga só sai depois que a nova está no banco.
 */
export async function definirCapa(id: string, bytes: Buffer): Promise<{ capaUrl: string }> {
  const contexto = await contextoComPermissao('editar_evento')
  const imagem = await prepararImagem(bytes, 'capa')
  const anterior = await obter(id)

  const url = await guardarImagem(contexto.organizacaoId, 'capa', imagem)
  try {
    const alterou = await comOrg(contexto, (tx) =>
      repositorio.atualizar(contexto.organizacaoId, tx, id, {
        capaUrl: url,
        atualizadoPor: contexto.usuarioId,
      }),
    )
    if (!alterou) throw naoEncontrado('evento')
  } catch (erro) {
    await apagarImagem(url)
    throw erro
  }
  await apagarImagem(anterior.capaUrl)
  return { capaUrl: url }
}

/** Tira a foto: o cartaz volta à arte gerada pela cor do evento. */
export async function removerCapa(id: string): Promise<{ capaUrl: null }> {
  const contexto = await contextoComPermissao('editar_evento')
  const anterior = await obter(id)
  const alterou = await comOrg(contexto, (tx) =>
    repositorio.atualizar(contexto.organizacaoId, tx, id, {
      capaUrl: null,
      atualizadoPor: contexto.usuarioId,
    }),
  )
  if (!alterou) throw naoEncontrado('evento')
  await apagarImagem(anterior.capaUrl)
  return { capaUrl: null }
}
