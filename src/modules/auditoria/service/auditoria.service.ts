/**
 * Registro de atividade: o que a tela de Configurações › Atividade lê.
 *
 * Só o dono vê (`ver_atividade`, lib/papeis.ts). A escrita não passa por aqui:
 * é do gatilho do banco, e por isso nenhum service do sistema precisa lembrar
 * de anotar o que fez.
 */
import { comOrg } from '@/db/escopo'
import { contextoComPermissao } from '@/lib/tenant'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDeLocais from '@/modules/locais/service/local.service'
import * as servicoDePessoas from '@/modules/pessoas/service/pessoa.service'
import * as repositorio from '../repository/auditoria.repo'
import { filtroDeAtividade, ITENS_POR_PAGINA } from '../schema'
import type { ItemDeAtividade, OpcoesDeFiltro, PaginaDeAtividade } from '../types'

const CAMPOS_POR_ID = ['categoria_id', 'pessoa_id', 'local_id', 'canal_id'] as const

/**
 * Uma página do registro, do mais novo para o mais antigo.
 *
 * Os campos que guardam id de cadastro (`categoria_id: 'b1f…'`) saem com o
 * nome ATUAL ao lado, pelo service de cada cadastro — incluindo os inativos,
 * porque o histórico cita o que existia na época. Só busca o cadastro que a
 * página de fato cita.
 */
export async function listar(filtroBruto: unknown = {}): Promise<PaginaDeAtividade> {
  const contexto = await contextoComPermissao('ver_atividade')
  const filtro = filtroDeAtividade.parse(filtroBruto)

  const [emCursor, idCursor] = filtro.cursor?.split('|') ?? []
  const linhas = await comOrg(contexto, (tx) =>
    repositorio.listar(contexto.organizacaoId, tx, {
      cursor: emCursor && idCursor ? { em: emCursor, id: idCursor } : undefined,
      usuarioId: filtro.usuarioId,
      eventoId: filtro.eventoId,
      // Um a mais que a página: se vier, há mais para trás.
      limite: ITENS_POR_PAGINA + 1,
    }),
  )

  const temMais = linhas.length > ITENS_POR_PAGINA
  const pagina = temMais ? linhas.slice(0, ITENS_POR_PAGINA) : linhas
  const ultima = pagina.at(-1)

  return {
    itens: pagina.map(
      (linha): ItemDeAtividade => ({
        id: linha.id,
        em: linha.em.toISOString(),
        transacao: linha.transacao,
        usuarioId: linha.usuarioId,
        usuarioNome: linha.usuarioNome,
        tabela: linha.tabela,
        acao: linha.acao,
        rotulo: linha.rotulo,
        eventoId: linha.eventoId,
        eventoNome: linha.eventoNome,
        antes: linha.antes,
        depois: linha.depois,
      }),
    ),
    cursor: temMais && ultima ? `${ultima.emTexto}|${ultima.id}` : null,
    nomes: await nomesCitados(pagina),
  }
}

async function nomesCitados(linhas: repositorio.LinhaDeAtividade[]): Promise<Record<string, string>> {
  const citados = new Set<(typeof CAMPOS_POR_ID)[number]>()
  for (const linha of linhas) {
    for (const lado of [linha.antes, linha.depois]) {
      if (!lado) continue
      for (const campo of CAMPOS_POR_ID) if (lado[campo]) citados.add(campo)
    }
  }
  if (citados.size === 0) return {}

  const listas = await Promise.all([
    citados.has('categoria_id') ? servicoDeCategorias.listar({ incluirInativas: true }) : [],
    citados.has('pessoa_id') ? servicoDePessoas.listar({ incluirInativas: true }) : [],
    citados.has('local_id') ? servicoDeLocais.listar({ incluirInativos: true }) : [],
    citados.has('canal_id') ? servicoDeCanais.listar({ incluirInativos: true }) : [],
  ])
  const nomes: Record<string, string> = {}
  for (const lista of listas) for (const item of lista) nomes[item.id] = item.nome
  return nomes
}

/** As opções dos dois filtros da tela: pessoa e evento. */
export async function opcoesDeFiltro(): Promise<OpcoesDeFiltro> {
  const contexto = await contextoComPermissao('ver_atividade')
  const [pessoas, eventos] = await comOrg(contexto, async (tx) => [
    await repositorio.autores(contexto.organizacaoId, tx),
    await repositorio.eventosComAtividade(contexto.organizacaoId, tx),
  ])
  const ordenar = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'pt-BR')
  return {
    pessoas: pessoas.map((p) => ({ id: p.id, nome: p.nome ?? 'Pessoa removida' })).sort(ordenar),
    eventos: eventos.map((e) => ({ id: e.id, nome: e.nome ?? 'Evento sem nome' })).sort(ordenar),
  }
}
