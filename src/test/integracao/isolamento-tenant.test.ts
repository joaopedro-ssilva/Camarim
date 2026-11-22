/**
 * Teste de isolamento entre organizações — BLOQUEANTE NO CI (seção 5).
 *
 * "O vazamento de tenant é a falha mais grave possível num produto financeiro e
 * é sempre causado por uma query esquecida."
 *
 * O que este arquivo verifica, com banco de verdade:
 *
 *  1. Toda função de leitura de todo repository, chamada com o id da
 *     organização B, não devolve NADA da organização A.
 *  2. Toda função de escrita, chamada com o id da B sobre uma linha da A, não
 *     altera nem apaga nada.
 *  3. O RLS recusa um INSERT com `organizacao_id` forjado, mesmo que a
 *     aplicação erre.
 *  4. Sem contexto de organização, nenhuma linha aparece (falha fechada).
 *  5. Não existe repository no projeto fora da cobertura deste teste — se
 *     alguém criar um módulo novo e esquecer de cobri-lo, o CI reclama.
 *
 * Rodar: npm run test:integracao (precisa de DATABASE_URL e do banco migrado).
 */
import { existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { comOrg, semEscopo } from '@/db/escopo'
import { pool } from '@/db'
import * as esquema from '@/db/schema'
import * as repoCategorias from '@/modules/categorias/repository/categoria.repo'
import * as repoCanais from '@/modules/canais/repository/canal.repo'
import * as repoLocais from '@/modules/locais/repository/local.repo'
import * as repoPessoas from '@/modules/pessoas/repository/pessoa.repo'
import * as repoEventos from '@/modules/eventos/repository/evento.repo'
import * as repoCustos from '@/modules/custos/repository/custo.repo'
import * as repoReceitas from '@/modules/receitas/repository/receita.repo'
import * as repoOrganizacao from '@/modules/organizacao/repository/organizacao.repo'
import * as repoRecorrentes from '@/modules/recorrentes/repository/recorrente.repo'
import * as repoCronograma from '@/modules/cronograma/repository/cronograma.repo'
import * as repoAuditoria from '@/modules/auditoria/repository/auditoria.repo'
import * as repoAcessos from '@/modules/organizacao/repository/acesso.repo'
import * as repoEstoque from '@/modules/estoque/repository/estoque.repo'
import { dadosAnonimizados } from '@/modules/pessoas/domain/pessoa'
import { registrarAcesso } from '@/lib/registro-de-acesso'

interface Cenario {
  organizacaoId: string
  usuarioId: string
  categoriaCustoId: string
  categoriaReceitaId: string
  canalId: string
  localId: string
  pessoaId: string
  eventoId: string
  custoId: string
  receitaId: string
  recorrenteId: string
  campanhaId: string
  postId: string
}

const sufixo = Date.now().toString(36)

/*
 * Manaus, e nao Sao Paulo, de proposito: Sao Paulo e o TIMEZONE_PADRAO, e fuso
 * de teste igual ao padrao nao distingue "li o valor da organizacao" de "cai no
 * padrao calado". Foi exatamente essa coincidencia que esconteu o bug do fuso
 * por meses. Ver o teste "o perfil da organizacao SO aparece dentro do escopo".
 */
const FUSO_DE_TESTE = 'America/Manaus'
let a: Cenario
let b: Cenario

async function criarUsuario(rotulo: string): Promise<string> {
  const linhas = await semEscopo((banco) =>
    banco
      .insert(esquema.user)
      .values({ name: `teste ${rotulo}`, email: `teste-${rotulo}-${sufixo}@exemplo.test` })
      .returning({ id: esquema.user.id }),
  )
  const criado = linhas[0]
  if (!criado) throw new Error('não criou usuário de teste')
  return criado.id
}

async function montarCenario(rotulo: string): Promise<Cenario> {
  const usuarioId = await criarUsuario(rotulo)

  const orgs = await semEscopo((banco) =>
    banco
      .insert(esquema.organization)
      .values({ name: `Org ${rotulo} ${sufixo}`, slug: `org-${rotulo}-${sufixo}` })
      .returning({ id: esquema.organization.id }),
  )
  const organizacaoId = orgs[0]?.id
  if (!organizacaoId) throw new Error('não criou organização de teste')

  await semEscopo((banco) =>
    banco.insert(esquema.member).values({ organizationId: organizacaoId, userId: usuarioId, role: 'owner' }),
  )

  return comOrg(organizacaoId, async (tx) => {
    await tx
      .insert(esquema.perfilOrganizacao)
      .values({ organizacaoId, timezone: FUSO_DE_TESTE })

    const categoriaCustoId = await repoCategorias.inserir(organizacaoId, tx, {
      nome: `Atração ${rotulo}`,
      natureza: 'custo',
      ordem: 0,
      criadoPor: usuarioId,
    })
    const categoriaReceitaId = await repoCategorias.inserir(organizacaoId, tx, {
      nome: `Bilheteria ${rotulo}`,
      natureza: 'receita',
      ordem: 0,
      criadoPor: usuarioId,
    })
    const localId = await repoLocais.inserir(organizacaoId, tx, {
      nome: `Casa ${rotulo}`,
      endereco: `Rua ${rotulo}, 100`,
      capacidade: 300,
      observacoes: null,
      ordem: 0,
      criadoPor: usuarioId,
    })

    const canalId = await repoCanais.inserir(organizacaoId, tx, {
      nome: `Instagram ${rotulo}`,
      instagram: null,
      telefone: null,
      ordem: 0,
      criadoPor: usuarioId,
    })
    const pessoaId = await repoPessoas.inserir(organizacaoId, tx, {
      nome: `DJ ${rotulo}`,
      tipos: ['dj'],
      telefone: '11999998888',
      email: null,
      instagram: `dj${rotulo}`,
      valorPadraoCentavos: 250_000,
      chavePix: null,
      observacoes: null,
      criadoPor: usuarioId,
    })
    const eventoId = await repoEventos.inserir(organizacaoId, tx, {
      nome: `Festa ${rotulo}`,
      localId,
      dataInicio: new Date('2026-09-11T22:00:00Z'),
      dataFim: new Date('2026-09-12T05:00:00Z'),
      capacidade: 300,
      criadoPor: usuarioId,
    })
    const custoId = await repoCustos.inserir(organizacaoId, tx, {
      eventoId,
      categoriaId: categoriaCustoId,
      pessoaId,
      descricao: `cachê ${rotulo}`,
      tipoValor: 'fixo',
      valorOrcadoCentavos: 250_000,
      percentualBps: 0,
      ordem: 0,
      criadoPor: usuarioId,
    })
    const receitaId = await repoReceitas.inserir(organizacaoId, tx, {
      eventoId,
      categoriaId: categoriaReceitaId,
      descricao: `ingressos ${rotulo}`,
      valorPrevistoCentavos: 1_000_000,
      ordem: 0,
      criadoPor: usuarioId,
    })

    const recorrenteId = await repoRecorrentes.inserir(organizacaoId, tx, {
      categoriaId: categoriaCustoId,
      descricao: `aluguel ${rotulo}`,
      valorCentavos: 400_000,
      diaVencimento: 10,
      vigenciaInicio: '2026-01-01',
      vigenciaFim: null,
      criadoPor: usuarioId,
    })

    const campanhaId = await repoCronograma.inserirCampanha(organizacaoId, tx, {
      eventoId,
      nome: `Divulgação ${rotulo}`,
      dataInicio: '2026-09-01',
      dataFim: '2026-09-12',
      criadoPor: usuarioId,
    })
    const postId = await repoCronograma.inserirPost(organizacaoId, tx, {
      campanhaId,
      canalId,
      dataHora: new Date('2026-09-05T21:00:00Z'),
      titulo: `teaser ${rotulo}`,
      observacao: null,
      criadoPor: usuarioId,
    })

    return {
      organizacaoId,
      usuarioId,
      categoriaCustoId,
      categoriaReceitaId,
      canalId,
      localId,
      pessoaId,
      eventoId,
      custoId,
      receitaId,
      recorrenteId,
      campanhaId,
      postId,
    }
  })
}

beforeAll(async () => {
  a = await montarCenario('a')
  b = await montarCenario('b')
}, 30_000)

afterAll(async () => {
  for (const cenario of [a, b]) {
    if (!cenario) continue
    await semEscopo((banco) =>
      banco.execute(sql`delete from organization where id = ${cenario.organizacaoId}::uuid`),
    )
    await semEscopo((banco) =>
      banco.execute(sql`delete from "user" where id = ${cenario.usuarioId}::uuid`),
    )
    // Sem chave estrangeira de propósito (o acesso sobrevive à conta): limpa à mão.
    await semEscopo((banco) =>
      banco.execute(sql`delete from registro_de_acesso where usuario_id = ${cenario.usuarioId}::uuid`),
    )
  }
  await pool.end()
})

describe('leitura: a organização B nunca enxerga dado da A', () => {
  it('categorias', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) => repoCategorias.listar(b.organizacaoId, tx))
    expect(lista.map((item) => item.id)).not.toContain(a.categoriaCustoId)
    expect(lista.length).toBe(2)

    const alheia = await comOrg(b.organizacaoId, (tx) =>
      repoCategorias.porId(b.organizacaoId, tx, a.categoriaCustoId),
    )
    expect(alheia).toBeNull()
  })

  it('locais', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) => repoLocais.listar(b.organizacaoId, tx))
    expect(lista.map((item) => item.id)).not.toContain(a.localId)

    const alheio = await comOrg(b.organizacaoId, (tx) =>
      repoLocais.porId(b.organizacaoId, tx, a.localId),
    )
    expect(alheio).toBeNull()

    // Escrita cruzada precisa falhar silenciosamente (0 linhas), não estourar:
    // é assim que o filtro por organizacao_id se comporta quando o id é alheio.
    const alterou = await comOrg(b.organizacaoId, (tx) =>
      repoLocais.atualizar(b.organizacaoId, tx, a.localId, {
        nome: 'invadido',
        atualizadoPor: b.usuarioId,
      }),
    )
    expect(alterou).toBe(false)

    const excluiu = await comOrg(b.organizacaoId, (tx) =>
      repoLocais.excluir(b.organizacaoId, tx, a.localId),
    )
    expect(excluiu).toBe(false)
  })

  it('canais', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) => repoCanais.listar(b.organizacaoId, tx))
    expect(lista.map((item) => item.id)).not.toContain(a.canalId)

    const alheio = await comOrg(b.organizacaoId, (tx) =>
      repoCanais.porId(b.organizacaoId, tx, a.canalId),
    )
    expect(alheio).toBeNull()

    const contagem = await comOrg(b.organizacaoId, (tx) =>
      repoCanais.contarIds(b.organizacaoId, tx, [a.canalId]),
    )
    expect(contagem).toBe(0)
  })

  it('pessoas', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) => repoPessoas.listar(b.organizacaoId, tx))
    expect(lista.map((item) => item.id)).not.toContain(a.pessoaId)

    const selecao = await comOrg(b.organizacaoId, (tx) =>
      repoPessoas.paraSelecao(b.organizacaoId, tx),
    )
    expect(selecao.map((item) => item.id)).not.toContain(a.pessoaId)

    const alheia = await comOrg(b.organizacaoId, (tx) =>
      repoPessoas.porId(b.organizacaoId, tx, a.pessoaId),
    )
    expect(alheia).toBeNull()
  })

  it('eventos', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) => repoEventos.listar(b.organizacaoId, tx))
    expect(lista.map((item) => item.id)).not.toContain(a.eventoId)

    const proximos = await comOrg(b.organizacaoId, (tx) =>
      repoEventos.proximos(b.organizacaoId, tx, new Date('2020-01-01'), 50),
    )
    expect(proximos.map((item) => item.id)).not.toContain(a.eventoId)

    const alheio = await comOrg(b.organizacaoId, (tx) =>
      repoEventos.porId(b.organizacaoId, tx, a.eventoId),
    )
    expect(alheio).toBeNull()

    // Mesmo pedindo explicitamente o id do evento da outra organização.
    const linhas = await comOrg(b.organizacaoId, (tx) =>
      repoEventos.linhasDosEventos(b.organizacaoId, tx, [a.eventoId, b.eventoId]),
    )
    expect(linhas.custos.every((linha) => linha.eventoId === b.eventoId)).toBe(true)
    expect(linhas.receitas.every((linha) => linha.eventoId === b.eventoId)).toBe(true)
  })

  it('custos', async () => {
    const doEventoAlheio = await comOrg(b.organizacaoId, (tx) =>
      repoCustos.listarDoEvento(b.organizacaoId, tx, a.eventoId),
    )
    expect(doEventoAlheio).toHaveLength(0)

    const alheio = await comOrg(b.organizacaoId, (tx) =>
      repoCustos.porId(b.organizacaoId, tx, a.custoId),
    )
    expect(alheio).toBeNull()

    const pendencias = await comOrg(b.organizacaoId, (tx) =>
      repoCustos.pendencias(b.organizacaoId, tx),
    )
    expect(pendencias.map((item) => item.id)).not.toContain(a.custoId)

    const contagem = await comOrg(b.organizacaoId, (tx) =>
      repoCustos.contarIdsDoEvento(b.organizacaoId, tx, a.eventoId, [a.custoId]),
    )
    expect(contagem).toBe(0)
  })

  it('receitas', async () => {
    const doEventoAlheio = await comOrg(b.organizacaoId, (tx) =>
      repoReceitas.listarDoEvento(b.organizacaoId, tx, a.eventoId),
    )
    expect(doEventoAlheio).toHaveLength(0)

    const alheia = await comOrg(b.organizacaoId, (tx) =>
      repoReceitas.porId(b.organizacaoId, tx, a.receitaId),
    )
    expect(alheia).toBeNull()

    const contagem = await comOrg(b.organizacaoId, (tx) =>
      repoReceitas.contarIdsDoEvento(b.organizacaoId, tx, a.eventoId, [a.receitaId]),
    )
    expect(contagem).toBe(0)

    // As somas por categoria e por canal (telas de Categorias e Canais) leem
    // receita_evento JUNTO com evento: o join não pode abrir porta para o
    // dinheiro da outra organização.
    const setembro = {
      inicio: new Date('2026-09-01T03:00:00Z'),
      fim: new Date('2026-10-01T03:00:00Z'),
    }
    const porCategoria = await comOrg(b.organizacaoId, (tx) =>
      repoReceitas.recebidoPorCategoria(b.organizacaoId, tx, setembro),
    )
    expect(porCategoria.map((item) => item.categoriaId)).not.toContain(a.categoriaReceitaId)

    const porCanal = await comOrg(b.organizacaoId, (tx) =>
      repoReceitas.recebidoPorCanal(b.organizacaoId, tx, setembro),
    )
    expect(porCanal.map((item) => item.canalId)).not.toContain(a.canalId)
  })

  it('custos recorrentes', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) =>
      repoRecorrentes.listar(b.organizacaoId, tx, { incluirInativos: true }),
    )
    expect(lista.map((item) => item.id)).not.toContain(a.recorrenteId)
    expect(lista).toHaveLength(1)

    const alheio = await comOrg(b.organizacaoId, (tx) =>
      repoRecorrentes.porId(b.organizacaoId, tx, a.recorrenteId),
    )
    expect(alheio).toBeNull()
  })

  it('cronograma', async () => {
    const alheia = await comOrg(b.organizacaoId, (tx) =>
      repoCronograma.campanhaDoEvento(b.organizacaoId, tx, a.eventoId),
    )
    expect(alheia).toBeNull()

    const porId = await comOrg(b.organizacaoId, (tx) =>
      repoCronograma.campanhaPorId(b.organizacaoId, tx, a.campanhaId),
    )
    expect(porId).toBeNull()

    // Mesmo pedindo explicitamente a campanha da outra organização.
    const posts = await comOrg(b.organizacaoId, (tx) =>
      repoCronograma.postsDaCampanha(b.organizacaoId, tx, a.campanhaId),
    )
    expect(posts).toHaveLength(0)

    const post = await comOrg(b.organizacaoId, (tx) =>
      repoCronograma.postPorId(b.organizacaoId, tx, a.postId),
    )
    expect(post).toBeNull()
  })

  it('perfil da organização', async () => {
    const perfil = await comOrg(b.organizacaoId, (tx) =>
      repoOrganizacao.obterPerfil(a.organizacaoId, tx),
    )
    expect(perfil).toBeNull()
  })

  /*
   * Membros e convites vivem em tabelas do Better Auth, que NÃO têm RLS: elas
   * não seguem a convenção 'organizacao_id' que rls.sql varre. Aqui o filtro
   * do repository é a defesa inteira, não a primeira de duas — por isso este
   * teste importa mais que os outros, não menos.
   */
  it('membros e convites, que não têm RLS por trás', async () => {
    const membros = await comOrg(b.organizacaoId, (tx) =>
      repoOrganizacao.listarMembros(b.organizacaoId, tx),
    )
    expect(membros).toHaveLength(1)
    expect(membros[0]?.usuarioId).toBe(b.usuarioId)
    expect(membros.map((m) => m.usuarioId)).not.toContain(a.usuarioId)

    // Pedindo explicitamente a organização alheia, com o contexto de B setado.
    const alheios = await comOrg(b.organizacaoId, (tx) =>
      repoOrganizacao.listarMembros(a.organizacaoId, tx),
    )
    expect(alheios.map((m) => m.usuarioId)).not.toContain(b.usuarioId)

    const convites = await comOrg(b.organizacaoId, (tx) =>
      repoOrganizacao.listarConvites(b.organizacaoId, tx),
    )
    expect(convites).toHaveLength(0)
  })
})

describe('escrita: a organização B não altera dado da A', () => {
  it('não atualiza categoria alheia', async () => {
    const alterou = await comOrg(b.organizacaoId, (tx) =>
      repoCategorias.atualizar(b.organizacaoId, tx, a.categoriaCustoId, {
        nome: 'invadida',
        atualizadoPor: b.usuarioId,
      }),
    )
    expect(alterou).toBe(false)

    const original = await comOrg(a.organizacaoId, (tx) =>
      repoCategorias.porId(a.organizacaoId, tx, a.categoriaCustoId),
    )
    expect(original?.nome).toBe('Atração a')
  })

  it('não atualiza custo alheio', async () => {
    const alterou = await comOrg(b.organizacaoId, (tx) =>
      repoCustos.atualizar(b.organizacaoId, tx, a.custoId, {
        valorOrcadoCentavos: 1,
        atualizadoPor: b.usuarioId,
      }),
    )
    expect(alterou).toBe(false)

    const original = await comOrg(a.organizacaoId, (tx) =>
      repoCustos.porId(a.organizacaoId, tx, a.custoId),
    )
    expect(original?.valorOrcadoCentavos).toBe(250_000)
  })

  it('não exclui evento alheio', async () => {
    const removeu = await comOrg(b.organizacaoId, (tx) =>
      repoEventos.excluir(b.organizacaoId, tx, a.eventoId),
    )
    expect(removeu).toBe(false)

    const original = await comOrg(a.organizacaoId, (tx) =>
      repoEventos.porId(a.organizacaoId, tx, a.eventoId),
    )
    expect(original).not.toBeNull()
  })

  /*
   * `organization` é do Better Auth e não tem RLS: o where por id do
   * repository é a defesa inteira de renomear.
   */
  it('não renomeia a organização alheia', async () => {
    await comOrg(b.organizacaoId, (tx) =>
      repoOrganizacao.renomear(b.organizacaoId, tx, `Org b renomeada ${Date.now()}`),
    )
    const [daA] = await semEscopo((banco) =>
      banco
        .select({ nome: esquema.organization.name })
        .from(esquema.organization)
        .where(sql`${esquema.organization.id} = ${a.organizacaoId}::uuid`),
    )
    expect(daA?.nome).toMatch(/^Org a /)
  })

  it('não exclui pessoa alheia', async () => {
    const removeu = await comOrg(b.organizacaoId, (tx) =>
      repoPessoas.excluir(b.organizacaoId, tx, a.pessoaId),
    )
    expect(removeu).toBe(false)
  })
})

/*
 * A chave estrangeira simples só garante que a linha citada existe. As
 * compostas de constraints.sql garantem que ela é da MESMA organização — o RLS
 * não pega isso, porque valida a linha gravada, não a citada (revisão de
 * 2026-11-19, seção 2.1). Cada caso abaixo era aceito antes.
 */
describe('referência só para linha da mesma organização', () => {
  const codigoDoErro = (erro: unknown) =>
    (erro as { cause?: { code?: string } }).cause?.code ?? (erro as { code?: string }).code

  it('custo da B não aponta para pessoa da A', async () => {
    const erro = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`update custo_evento set pessoa_id = ${a.pessoaId}::uuid where id = ${b.custoId}::uuid`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('23503')
  })

  it('evento da B não aponta para local da A', async () => {
    const erro = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`update evento set local_id = ${a.localId}::uuid where id = ${b.eventoId}::uuid`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('23503')
  })

  it('a B não lança custo no evento da A', async () => {
    const erro = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`
        insert into custo_evento (organizacao_id, evento_id, categoria_id, descricao)
        values (${b.organizacaoId}::uuid, ${a.eventoId}::uuid, ${b.categoriaCustoId}::uuid, 'intrusa')
      `),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('23503')
  })

  it('receita da B não usa canal nem categoria da A', async () => {
    const comCanal = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`update receita_evento set canal_id = ${a.canalId}::uuid where id = ${b.receitaId}::uuid`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(comCanal)).toBe('23503')

    const comCategoria = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(
        sql`update receita_evento set categoria_id = ${a.categoriaReceitaId}::uuid where id = ${b.receitaId}::uuid`,
      ),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(comCategoria)).toBe('23503')
  })

  it('excluir a pessoa continua limpando só o pessoa_id do custo', async () => {
    const pessoaId = await comOrg(b.organizacaoId, async (tx) => {
      const [criada] = await tx
        .insert(esquema.pessoa)
        .values({ organizacaoId: b.organizacaoId, nome: 'Some logo', tipos: ['dj'] })
        .returning({ id: esquema.pessoa.id })
      await tx
        .update(esquema.custoEvento)
        .set({ pessoaId: criada!.id })
        .where(eq(esquema.custoEvento.id, b.custoId))
      return criada!.id
    })

    await comOrg(b.organizacaoId, (tx) => repoPessoas.excluir(b.organizacaoId, tx, pessoaId))

    const custo = await comOrg(b.organizacaoId, (tx) => repoCustos.porId(b.organizacaoId, tx, b.custoId))
    expect(custo).not.toBeNull()
    expect(custo?.pessoaId).toBeNull()
  })
})

describe('o banco é a segunda camada, não só a aplicação', () => {
  it('o RLS recusa INSERT com organizacao_id forjado', async () => {
    const erro = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`
        insert into pessoa (organizacao_id, nome, tipos)
        values (${a.organizacaoId}::uuid, 'forjada', '{dj}')
      `),
    ).catch((capturado: unknown) => capturado)

    expect(erro).toBeInstanceOf(Error)
    // O Drizzle embrulha o erro do driver; a mensagem do Postgres fica na causa.
    // 42501 é insufficient_privilege, que é como o RLS recusa o WITH CHECK.
    const causa = (erro as { cause?: { code?: string; message?: string } }).cause
    expect(causa?.code).toBe('42501')
    expect(causa?.message ?? '').toMatch(/row-level security/i)
  })

  it('sem contexto de organização, nenhuma linha de dado aparece', async () => {
    const linhas = await semEscopo((banco) =>
      banco.execute(sql`select count(*)::int as total from pessoa`),
    )
    // `semEscopo` não seta app.organizacao_id: a policy nega tudo. Falha fechada.
    expect(Number(linhas.rows[0]?.total ?? -1)).toBe(0)
  })

  /*
   * ESTE TESTE EXISTE POR CAUSA DE UM BUG REAL, e o bug foi este:
   * `lib/tenant.ts` lia `perfil_organizacao` por `leftJoin` dentro de
   * `semEscopo`. A tabela tem coluna `organizacao_id`, então `rls.sql` a
   * protege como qualquer outra — o join devolvia NULL em todas as colunas do
   * perfil, calado, e `contexto.timezone` caia sempre no padrão.
   *
   * O efeito: a organização escolhia o fuso em Configurações, a gravacão
   * funcionava, a própria tela mostrava o valor de volta (porque ELA lê por
   * `comOrg`) e todo o resto do sistema seguia calculando dia civil em São
   * Paulo. Para uma produtora em Manaus, a virada do dia e o mês inteiro
   * saíam deslocados — e em São Paulo, onde se testa, o valor certo e o
   * padrão são o mesmo, então nada aparecia.
   *
   * É a única camada que pega isto: typecheck e lint não têm o que dizer, e
   * teste unitário não tem banco. Falha fechada que apaga configuração em vez
   * de recusar acesso é pior que erro: é erro que se parece com padrão.
   */
  it('o perfil da organização SÓ aparece dentro do escopo dela', async () => {
    const naoEscopado = await semEscopo((banco) =>
      banco.execute(sql`
        select timezone from perfil_organizacao
        where organizacao_id = ${a.organizacaoId}::uuid
      `),
    )
    expect(naoEscopado.rows).toHaveLength(0)

    const escopado = await comOrg(a.organizacaoId, (tx) =>
      tx.execute(sql`
        select timezone from perfil_organizacao
        where organizacao_id = ${a.organizacaoId}::uuid
      `),
    )
    expect(escopado.rows).toHaveLength(1)
    expect(escopado.rows[0]?.timezone).toBe(FUSO_DE_TESTE)
  })
})

/** Código do Postgres por trás do erro que o Drizzle embrulha. */
function codigoDoErro(erro: unknown): string | undefined {
  return (erro as { cause?: { code?: string } }).cause?.code
}

/**
 * Registro de atividade (src/db/sql/auditoria.sql). Três promessas que a tela
 * faz e que só o banco pode cumprir: anota sozinho, cada organização lê só o
 * seu, e ninguém — nem a aplicação — apaga ou reescreve uma linha.
 */
describe('registro de atividade', () => {
  it('o gatilho anota a mudança com autor, evento e só o que mudou', async () => {
    await comOrg({ organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }, (tx) =>
      tx
        .update(esquema.custoEvento)
        // `ordem` muda junto e NÃO pode aparecer: é ruído de arrastar linha.
        .set({ valorOrcadoCentavos: 260_000, ordem: 9 })
        .where(eq(esquema.custoEvento.id, a.custoId)),
    )

    const linhas = await comOrg(a.organizacaoId, (tx) =>
      repoAuditoria.listar(a.organizacaoId, tx, { limite: 5 }),
    )
    const ultima = linhas[0]
    expect(ultima?.tabela).toBe('custo_evento')
    expect(ultima?.acao).toBe('alterou')
    expect(ultima?.usuarioId).toBe(a.usuarioId)
    expect(ultima?.usuarioNome).toBe('teste a')
    expect(ultima?.eventoNome).toBe('Festa a')
    expect(ultima?.rotulo).toBe('cachê a')
    expect(ultima?.antes).toEqual({ valor_orcado_centavos: 250_000 })
    expect(ultima?.depois).toEqual({ valor_orcado_centavos: 260_000 })
  })

  it('mudança só de ordem não vira registro', async () => {
    const antes = await comOrg(a.organizacaoId, (tx) =>
      repoAuditoria.listar(a.organizacaoId, tx, { limite: 1 }),
    )
    await comOrg({ organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }, (tx) =>
      tx.update(esquema.custoEvento).set({ ordem: 3 }).where(eq(esquema.custoEvento.id, a.custoId)),
    )
    const depois = await comOrg(a.organizacaoId, (tx) =>
      repoAuditoria.listar(a.organizacaoId, tx, { limite: 1 }),
    )
    expect(depois[0]?.id).toBe(antes[0]?.id)
  })

  it('a organização B não lê o registro da A', async () => {
    const lista = await comOrg(b.organizacaoId, (tx) =>
      repoAuditoria.listar(b.organizacaoId, tx, { limite: 500 }),
    )
    expect(lista.length).toBeGreaterThan(0)
    expect(lista.map((linha) => linha.eventoId)).not.toContain(a.eventoId)

    const pessoas = await comOrg(b.organizacaoId, (tx) =>
      repoAuditoria.autores(b.organizacaoId, tx),
    )
    expect(pessoas.map((p) => p.id)).not.toContain(a.usuarioId)

    const eventos = await comOrg(b.organizacaoId, (tx) =>
      repoAuditoria.eventosComAtividade(b.organizacaoId, tx),
    )
    expect(eventos.map((e) => e.id)).toEqual([b.eventoId])

    // O repository da B chamado com o id da A, e com o escopo da B: o RLS segura.
    const forcado = await comOrg(b.organizacaoId, (tx) =>
      repoAuditoria.listar(a.organizacaoId, tx, { limite: 500 }),
    )
    expect(forcado).toHaveLength(0)
  })

  it('o papel da aplicação não reescreve nem apaga o registro', async () => {
    const reescrever = await comOrg(a.organizacaoId, (tx) =>
      tx.execute(sql`update registro_de_alteracao set acao = 'criou'`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(reescrever)).toBe('42501')

    const apagar = await comOrg(a.organizacaoId, (tx) =>
      tx.execute(sql`delete from registro_de_alteracao`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(apagar)).toBe('42501')
  })

  it('excluir a pessoa anonimiza a ficha dela no registro, e guarda quem excluiu', async () => {
    const autor = { organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }
    const pessoaId = await comOrg(autor, (tx) =>
      repoPessoas.inserir(a.organizacaoId, tx, {
        nome: 'Fulana Pedido de Exclusão',
        tipos: ['equipe'],
        telefone: '11912345678',
        email: 'fulana@exemplo.test',
        instagram: 'fulana',
        valorPadraoCentavos: 30_000,
        chavePix: 'fulana@exemplo.test',
        observacoes: 'mora longe',
        criadoPor: a.usuarioId,
      }),
    )
    await comOrg(autor, (tx) =>
      tx.update(esquema.pessoa).set({ telefone: '11900000000' }).where(eq(esquema.pessoa.id, pessoaId)),
    )
    await comOrg(autor, (tx) => tx.delete(esquema.pessoa).where(eq(esquema.pessoa.id, pessoaId)))

    const linhas = await comOrg(a.organizacaoId, (tx) =>
      tx
        .select()
        .from(esquema.registroDeAlteracao)
        .where(eq(esquema.registroDeAlteracao.registroId, pessoaId)),
    )
    expect(linhas.map((l) => l.acao).sort()).toEqual(['alterou', 'criou', 'excluiu'])
    const texto = JSON.stringify(linhas)
    for (const pessoal of ['Fulana', '1191234', '1190000', 'fulana@', 'mora longe']) {
      expect(texto).not.toContain(pessoal)
    }
    const exclusao = linhas.find((l) => l.acao === 'excluiu')
    expect(exclusao?.usuarioId).toBe(a.usuarioId)
    expect(exclusao?.rotulo).toBe('Pessoa excluída')
    expect(exclusao?.antes).toMatchObject({
      nome: '(anonimizado)',
      tipos: ['equipe'],
      valor_padrao_centavos: 30_000,
    })
  })

  it('a pessoa com custo, que é anonimizada em vez de apagada, também sai do registro', async () => {
    const autor = { organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }
    const pessoaId = await comOrg(autor, (tx) =>
      repoPessoas.inserir(a.organizacaoId, tx, {
        nome: 'Ciclana Com Custo',
        tipos: ['dj'],
        telefone: '11955554444',
        email: null,
        instagram: 'ciclana',
        valorPadraoCentavos: null,
        chavePix: '11955554444',
        observacoes: null,
        criadoPor: a.usuarioId,
      }),
    )
    // O mesmo UPDATE que pessoa.service.excluir faz quando há vínculo.
    await comOrg(autor, (tx) =>
      repoPessoas.atualizar(a.organizacaoId, tx, pessoaId, {
        ...dadosAnonimizados(),
        tipos: ['outro'],
        atualizadoPor: a.usuarioId,
      }),
    )

    const linhas = await comOrg(a.organizacaoId, (tx) =>
      tx
        .select()
        .from(esquema.registroDeAlteracao)
        .where(eq(esquema.registroDeAlteracao.registroId, pessoaId)),
    )
    expect(linhas).toHaveLength(2)
    const texto = JSON.stringify(linhas)
    expect(texto).not.toContain('Ciclana')
    expect(texto).not.toContain('1195555')
    expect(linhas.every((l) => l.rotulo === 'Pessoa excluída')).toBe(true)
  })

  it('excluir a venda externa anonimiza comprador e anotação no registro', async () => {
    const autor = { organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }
    const receitaId = await comOrg(autor, (tx) =>
      repoReceitas.inserir(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        categoriaId: a.categoriaReceitaId,
        descricao: 'camarote 3',
        valorPrevistoCentavos: 150_000,
        ordem: 9,
        criadoPor: a.usuarioId,
      }),
    )
    await comOrg(autor, (tx) =>
      tx
        .update(esquema.receitaEvento)
        .set({ comprador: 'Beltrano Comprador', observacoes: 'paga na porta, CPF 123' })
        .where(eq(esquema.receitaEvento.id, receitaId)),
    )
    await comOrg(autor, (tx) =>
      tx.delete(esquema.receitaEvento).where(eq(esquema.receitaEvento.id, receitaId)),
    )

    const linhas = await comOrg(a.organizacaoId, (tx) =>
      tx
        .select()
        .from(esquema.registroDeAlteracao)
        .where(eq(esquema.registroDeAlteracao.registroId, receitaId)),
    )
    expect(linhas).toHaveLength(3)
    const texto = JSON.stringify(linhas)
    expect(texto).not.toContain('Beltrano')
    expect(texto).not.toContain('CPF 123')
    // A descrição não é dado pessoal e continua dizendo o que foi vendido.
    expect(linhas.find((l) => l.acao === 'excluiu')?.rotulo).toBe('camarote 3')
  })

  it('o RLS recusa registro forjado em nome de outra organização', async () => {
    const erro = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`
        insert into registro_de_alteracao (organizacao_id, tabela, acao)
        values (${a.organizacaoId}::uuid, 'evento', 'excluiu')
      `),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('42501')
  })
})

describe('registro de acesso (Marco Civil, art. 15)', () => {
  it('grava a entrada com e-mail e IP e apaga o que passou de seis meses', async () => {
    await semEscopo((banco) =>
      banco.execute(sql`
        insert into registro_de_acesso (usuario_id, email, ip, criado_em)
        values (${a.usuarioId}::uuid, 'antigo@exemplo.test', '10.0.0.1', now() - interval '7 months'),
               (${a.usuarioId}::uuid, 'recente@exemplo.test', '10.0.0.2', now() - interval '5 months')
      `),
    )
    await registrarAcesso({ usuarioId: a.usuarioId, ip: '203.0.113.9', navegador: 'teste' })

    const linhas = await semEscopo((banco) =>
      banco
        .select()
        .from(esquema.registroDeAcesso)
        .where(eq(esquema.registroDeAcesso.usuarioId, a.usuarioId)),
    )
    const ips = linhas.map((l) => l.ip).sort()
    expect(ips).toEqual(['10.0.0.2', '203.0.113.9'])
    expect(linhas.find((l) => l.ip === '203.0.113.9')?.email).toMatch(/@/)
  })

  it('a aplicação não reescreve um acesso', async () => {
    const erro = await semEscopo((banco) =>
      banco.execute(sql`update registro_de_acesso set ip = '0.0.0.0'`),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('42501')
  })
})

/**
 * Acesso por evento (src/db/sql/acesso.sql). O cenário: na organização A, a
 * pessoa R é restrita e só foi chamada para a "Festa a"; existe uma segunda
 * festa que ela não pode nem saber que existe. G é gestora da A, sem restrição.
 *
 * Tudo aqui roda com o AUTOR na transação, que é o que a aplicação faz: a
 * restrição é de pessoa, não de organização.
 */
describe('acesso por evento', () => {
  let restritoId: string
  let gestorId: string
  let outroEventoId: string
  let outroCustoId: string
  const comoR = <T>(executar: Parameters<typeof comOrg<T>>[1]) =>
    comOrg<T>({ organizacaoId: a.organizacaoId, usuarioId: restritoId }, executar)
  const comoDono = <T>(executar: Parameters<typeof comOrg<T>>[1]) =>
    comOrg<T>({ organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }, executar)

  beforeAll(async () => {
    restritoId = await criarUsuario('restrito')
    gestorId = await criarUsuario('gestor')
    await semEscopo((banco) =>
      banco.insert(esquema.member).values([
        { organizationId: a.organizacaoId, userId: restritoId, role: 'member' },
        { organizationId: a.organizacaoId, userId: gestorId, role: 'admin' },
      ]),
    )
    await comoDono(async (tx) => {
      outroEventoId = await repoEventos.inserir(a.organizacaoId, tx, {
        nome: 'Festa secreta',
        localId: a.localId,
        dataInicio: new Date('2026-10-11T22:00:00Z'),
        dataFim: new Date('2026-10-12T05:00:00Z'),
        capacidade: 100,
        criadoPor: a.usuarioId,
      })
      outroCustoId = await repoCustos.inserir(a.organizacaoId, tx, {
        eventoId: outroEventoId,
        categoriaId: a.categoriaCustoId,
        pessoaId: null,
        descricao: 'cachê secreto',
        tipoValor: 'fixo',
        valorOrcadoCentavos: 900_000,
        percentualBps: 0,
        ordem: 0,
        criadoPor: a.usuarioId,
      })
      await repoAcessos.restringir(a.organizacaoId, tx, restritoId, a.usuarioId)
      await repoAcessos.definirAcesso(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        usuarioId: restritoId,
        papel: 'leitor',
        autorId: a.usuarioId,
      })
    })
  })

  afterAll(async () => {
    for (const id of [restritoId, gestorId]) {
      if (id) await semEscopo((banco) => banco.execute(sql`delete from "user" where id = ${id}::uuid`))
    }
  })

  it('a pessoa restrita enxerga só o evento liberado, e nada do que é da produtora inteira', async () => {
    const eventos = await comoR((tx) => tx.select({ id: esquema.evento.id }).from(esquema.evento))
    expect(eventos.map((e) => e.id)).toEqual([a.eventoId])

    const custos = await comoR((tx) => tx.select({ id: esquema.custoEvento.id }).from(esquema.custoEvento))
    expect(custos.map((c) => c.id)).toEqual([a.custoId])

    // Divulgação do evento liberado aparece; custo fixo e registro de atividade, não.
    const posts = await comoR((tx) => tx.select({ id: esquema.postPlanejado.id }).from(esquema.postPlanejado))
    expect(posts.map((p) => p.id)).toEqual([a.postId])
    const fixos = await comoR((tx) => tx.select().from(esquema.custoRecorrente))
    expect(fixos).toHaveLength(0)
    const registro = await comoR((tx) => tx.select().from(esquema.registroDeAlteracao))
    expect(registro).toHaveLength(0)

    // Cadastros ela lê: escolhe a categoria do custo pelo nome.
    const categorias = await comoR((tx) => tx.select().from(esquema.categoria))
    expect(categorias.length).toBeGreaterThan(0)
  })

  it('a tela pergunta o papel à mesma função que as policies usam', async () => {
    const noLiberado = await comoR((tx) => repoEventos.papelNoEvento(a.organizacaoId, tx, a.eventoId))
    expect(noLiberado).toBe('leitor')
    const noSecreto = await comoR((tx) => repoEventos.papelNoEvento(a.organizacaoId, tx, outroEventoId))
    expect(noSecreto).toBeNull()
    const doDono = await comoDono((tx) => repoEventos.papelNoEvento(a.organizacaoId, tx, outroEventoId))
    expect(doDono).toBe('editor')
  })

  it('quem não está restrito continua vendo tudo', async () => {
    const doDono = await comoDono((tx) => tx.select({ id: esquema.evento.id }).from(esquema.evento))
    expect(doDono.map((e) => e.id).sort()).toEqual([a.eventoId, outroEventoId].sort())
    const daGestora = await comOrg({ organizacaoId: a.organizacaoId, usuarioId: gestorId }, (tx) =>
      tx.select({ id: esquema.evento.id }).from(esquema.evento),
    )
    expect(daGestora).toHaveLength(2)
  })

  it('como leitora, ela não altera nem lança nada no evento', async () => {
    const alterou = await comoR((tx) =>
      tx
        .update(esquema.custoEvento)
        .set({ valorOrcadoCentavos: 1 })
        .where(eq(esquema.custoEvento.id, a.custoId))
        .returning({ id: esquema.custoEvento.id }),
    )
    expect(alterou).toHaveLength(0)

    const lancar = await comoR((tx) =>
      repoCustos.inserir(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        categoriaId: a.categoriaCustoId,
        pessoaId: null,
        descricao: 'intruso',
        tipoValor: 'fixo',
        valorOrcadoCentavos: 1,
        percentualBps: 0,
        ordem: 9,
        criadoPor: restritoId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(lancar)).toBe('42501')
  })

  it('como editora, edita o evento liberado e continua sem tocar no outro', async () => {
    await comoDono((tx) =>
      repoAcessos.definirAcesso(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        usuarioId: restritoId,
        papel: 'editor',
        autorId: a.usuarioId,
      }),
    )

    const alterou = await comoR((tx) =>
      tx
        .update(esquema.custoEvento)
        .set({ descricao: 'cachê conferido' })
        .where(eq(esquema.custoEvento.id, a.custoId))
        .returning({ id: esquema.custoEvento.id }),
    )
    expect(alterou).toHaveLength(1)

    // Mover o custo para o evento que ela não vê: o WITH CHECK do update recusa.
    const mover = await comoR((tx) =>
      tx
        .update(esquema.custoEvento)
        .set({ eventoId: outroEventoId })
        .where(eq(esquema.custoEvento.id, a.custoId)),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(mover)).toBe('42501')

    const alheio = await comoR((tx) =>
      tx
        .update(esquema.custoEvento)
        .set({ valorOrcadoCentavos: 1 })
        .where(eq(esquema.custoEvento.id, outroCustoId))
        .returning({ id: esquema.custoEvento.id }),
    )
    expect(alheio).toHaveLength(0)
  })

  it('não cria nem exclui evento, e não mexe em cadastro', async () => {
    const criar = await comoR((tx) =>
      repoEventos.inserir(a.organizacaoId, tx, {
        nome: 'Festa da R',
        localId: a.localId,
        dataInicio: new Date('2026-11-11T22:00:00Z'),
        dataFim: new Date('2026-11-12T05:00:00Z'),
        capacidade: 10,
        criadoPor: restritoId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(criar)).toBe('42501')

    const excluir = await comoR((tx) =>
      tx
        .delete(esquema.evento)
        .where(eq(esquema.evento.id, a.eventoId))
        .returning({ id: esquema.evento.id }),
    )
    expect(excluir).toHaveLength(0)

    const categoria = await comoR((tx) =>
      repoCategorias.inserir(a.organizacaoId, tx, {
        nome: 'categoria da R',
        natureza: 'custo',
        ordem: 99,
        criadoPor: restritoId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(categoria)).toBe('42501')
  })

  it('ninguém além do dono libera acesso — nem ela para si, nem a gestora', async () => {
    const seLiberar = await comoR((tx) =>
      repoAcessos.definirAcesso(a.organizacaoId, tx, {
        eventoId: outroEventoId,
        usuarioId: restritoId,
        papel: 'editor',
        autorId: restritoId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(seLiberar)).toBe('42501')

    // Apagar a própria restrição: a policy esconde a linha do DELETE.
    await comoR((tx) => repoAcessos.liberarTudo(a.organizacaoId, tx, restritoId))
    const continua = await comoDono((tx) => repoAcessos.estaRestrito(a.organizacaoId, tx, restritoId))
    expect(continua).toBe(true)

    const pelaGestora = await comOrg({ organizacaoId: a.organizacaoId, usuarioId: gestorId }, (tx) =>
      repoAcessos.definirAcesso(a.organizacaoId, tx, {
        eventoId: outroEventoId,
        usuarioId: restritoId,
        papel: 'leitor',
        autorId: gestorId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(pelaGestora)).toBe('42501')
  })

  it('a organização B não lê nem escreve as liberações da A', async () => {
    const lidas = await comOrg(b.organizacaoId, (tx) =>
      repoAcessos.acessosDoUsuario(a.organizacaoId, tx, restritoId),
    )
    expect(lidas).toHaveLength(0)
    const resumo = await comOrg(b.organizacaoId, (tx) => repoAcessos.resumoDeRestricoes(b.organizacaoId, tx))
    expect(resumo.size).toBe(0)
    const membro = await comOrg(b.organizacaoId, async (tx) => {
      const [vinculo] = await tx
        .select({ id: esquema.member.id })
        .from(esquema.member)
        .where(eq(esquema.member.userId, restritoId))
      return vinculo ? repoAcessos.membroPorId(b.organizacaoId, tx, vinculo.id) : null
    })
    expect(membro).toBeNull()

    await comOrg({ organizacaoId: b.organizacaoId, usuarioId: b.usuarioId }, (tx) =>
      repoAcessos.removerAcesso(b.organizacaoId, tx, a.eventoId, restritoId),
    )
    const aindaLa = await comoDono((tx) => repoAcessos.acessosDoUsuario(a.organizacaoId, tx, restritoId))
    expect(aindaLa).toHaveLength(1)
  })

  it('liberar tudo devolve a produtora inteira, e as escolhas ficam guardadas', async () => {
    await comoDono((tx) => repoAcessos.liberarTudo(a.organizacaoId, tx, restritoId))
    const eventos = await comoR((tx) => tx.select({ id: esquema.evento.id }).from(esquema.evento))
    expect(eventos).toHaveLength(2)
    const guardadas = await comoDono((tx) => repoAcessos.acessosDoUsuario(a.organizacaoId, tx, restritoId))
    expect(guardadas).toEqual([{ eventoId: a.eventoId, papel: 'editor' }])
  })
})

/**
 * Estoque (docs/ESTOQUE.md): item e livro de movimentos. O saldo é a soma do
 * livro, pela função `saldos_de_estoque()`, porque o membro restrito enxerga só
 * as linhas dos eventos dele e a soma do que ele vê daria um número errado.
 */
describe('estoque', () => {
  let itemA: string
  let itemB: string
  let restritoId: string
  let festaProibidaId: string
  const comoA = <T>(executar: Parameters<typeof comOrg<T>>[1]) =>
    comOrg<T>({ organizacaoId: a.organizacaoId, usuarioId: a.usuarioId }, executar)
  const comoR = <T>(executar: Parameters<typeof comOrg<T>>[1]) =>
    comOrg<T>({ organizacaoId: a.organizacaoId, usuarioId: restritoId }, executar)
  const movimento = (
    itemId: string,
    tipo: 'compra' | 'sobra' | 'uso' | 'perda' | 'ajuste',
    quantidade: number,
    eventoId: string | null = null,
  ) => ({ itemId, tipo, quantidade, eventoId, dia: '2026-09-12', observacao: null, criadoPor: a.usuarioId })

  beforeAll(async () => {
    restritoId = await criarUsuario('estoque-restrito')
    await semEscopo((banco) =>
      banco.insert(esquema.member).values({ organizationId: a.organizacaoId, userId: restritoId, role: 'member' }),
    )
    itemA = await comoA(async (tx) => {
      const id = await repoEstoque.inserirItem(a.organizacaoId, tx, {
        nome: 'Vodca A',
        grupo: 'bebida',
        unidade: 'garrafa',
        custoReferenciaCentavos: 8_990,
        estoqueMinimo: 5,
        criadoPor: a.usuarioId,
      })
      await repoEstoque.inserirMovimento(a.organizacaoId, tx, movimento(id, 'compra', 20))
      await repoEstoque.inserirMovimento(a.organizacaoId, tx, movimento(id, 'uso', -6, a.eventoId))
      festaProibidaId = await repoEventos.inserir(a.organizacaoId, tx, {
        nome: 'Festa fora do acesso',
        localId: a.localId,
        dataInicio: new Date('2026-11-11T22:00:00Z'),
        dataFim: new Date('2026-11-12T05:00:00Z'),
        capacidade: 100,
        criadoPor: a.usuarioId,
      })
      await repoAcessos.restringir(a.organizacaoId, tx, restritoId, a.usuarioId)
      await repoAcessos.definirAcesso(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        usuarioId: restritoId,
        papel: 'editor',
        autorId: a.usuarioId,
      })
      return id
    })
    itemB = await comOrg({ organizacaoId: b.organizacaoId, usuarioId: b.usuarioId }, (tx) =>
      repoEstoque.inserirItem(b.organizacaoId, tx, {
        nome: 'Vodca B',
        grupo: 'bebida',
        unidade: 'garrafa',
        custoReferenciaCentavos: null,
        estoqueMinimo: null,
        criadoPor: b.usuarioId,
      }),
    )
  })

  afterAll(async () => {
    await comoA(async (tx) => {
      await tx.delete(esquema.movimentoEstoque).where(eq(esquema.movimentoEstoque.organizacaoId, a.organizacaoId))
      await repoAcessos.liberarTudo(a.organizacaoId, tx, restritoId)
    })
    await semEscopo((banco) => banco.execute(sql`delete from "user" where id = ${restritoId}::uuid`))
  })

  it('a organização B não lê item, saldo nem movimento da A', async () => {
    const itens = await comOrg(b.organizacaoId, (tx) => repoEstoque.listarItens(b.organizacaoId, tx))
    expect(itens.map((item) => item.id)).toEqual([itemB])

    const forcado = await comOrg(b.organizacaoId, (tx) => repoEstoque.itemPorId(a.organizacaoId, tx, itemA))
    expect(forcado).toBeNull()
    const livro = await comOrg(b.organizacaoId, (tx) =>
      repoEstoque.movimentosDoItem(a.organizacaoId, tx, itemA),
    )
    expect(livro).toHaveLength(0)
    const saldos = await comOrg(b.organizacaoId, (tx) =>
      tx.execute(sql`select item_id from public.saldos_de_estoque()`),
    )
    expect(saldos.rows.map((linha) => linha.item_id)).not.toContain(itemA)
  })

  it('o saldo é a soma do livro', async () => {
    const item = await comoA((tx) => repoEstoque.itemPorId(a.organizacaoId, tx, itemA))
    expect(item?.saldo).toBe(14)
  })

  it('movimento não cita item nem evento de outra organização', async () => {
    const comItemAlheio = await comOrg({ organizacaoId: b.organizacaoId, usuarioId: b.usuarioId }, (tx) =>
      repoEstoque.inserirMovimento(b.organizacaoId, tx, { ...movimento(itemA, 'compra', 1), criadoPor: b.usuarioId }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(comItemAlheio)).toBe('23503')

    const comEventoAlheio = await comOrg({ organizacaoId: b.organizacaoId, usuarioId: b.usuarioId }, (tx) =>
      repoEstoque.inserirMovimento(b.organizacaoId, tx, {
        ...movimento(itemB, 'sobra', 1, a.eventoId),
        criadoPor: b.usuarioId,
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(comEventoAlheio)).toBe('23503')
  })

  it('o banco recusa o sinal errado e festa em movimento que não é da folha', async () => {
    for (const errado of [
      movimento(itemA, 'compra', -1),
      movimento(itemA, 'uso', 1),
      movimento(itemA, 'ajuste', 0),
      movimento(itemA, 'compra', 1, a.eventoId),
    ]) {
      const erro = await comoA((tx) => repoEstoque.inserirMovimento(a.organizacaoId, tx, errado)).catch(
        (capturado: unknown) => capturado,
      )
      expect(codigoDoErro(erro)).toBe('23514')
    }
  })

  it('a folha tem uma linha por item e tipo em cada festa', async () => {
    const erro = await comoA((tx) =>
      repoEstoque.inserirMovimento(a.organizacaoId, tx, movimento(itemA, 'uso', -1, a.eventoId)),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(erro)).toBe('23505')
  })

  it('item com histórico não se apaga por fora do service', async () => {
    const erro = await comoA((tx) => repoEstoque.excluirItem(a.organizacaoId, tx, itemA)).catch(
      (capturado: unknown) => capturado,
    )
    expect(codigoDoErro(erro)).toBe('23503')
  })

  it('o restrito vê o saldo inteiro e só as linhas da festa dele', async () => {
    const [item] = await comoR((tx) => repoEstoque.listarItens(a.organizacaoId, tx))
    expect(item?.saldo).toBe(14)
    const livro = await comoR((tx) => repoEstoque.movimentosDoItem(a.organizacaoId, tx, itemA))
    expect(livro.map((linha) => linha.tipo)).toEqual(['uso'])
  })

  it('o editor restrito grava na própria festa e em nenhum outro lugar', async () => {
    await comoR((tx) =>
      repoEstoque.inserirMovimento(a.organizacaoId, tx, {
        ...movimento(itemA, 'sobra', 2, a.eventoId),
        criadoPor: restritoId,
      }),
    )
    for (const proibido of [
      movimento(itemA, 'sobra', 1, festaProibidaId),
      movimento(itemA, 'compra', 1),
    ]) {
      const erro = await comoR((tx) =>
        repoEstoque.inserirMovimento(a.organizacaoId, tx, { ...proibido, criadoPor: restritoId }),
      ).catch((capturado: unknown) => capturado)
      expect(codigoDoErro(erro)).toBe('42501')
    }
    const editarCadastro = await comoR((tx) =>
      repoEstoque.atualizarItem(a.organizacaoId, tx, itemA, { nome: 'hackeado', atualizadoPor: restritoId }),
    )
    expect(editarCadastro).toBe(false)
  })

  it('o editor restrito paga conta da festa dele, e nem a de outra festa nem custo fixo', async () => {
    const umPagamento = () => ({
      valorCentavos: 1_000,
      dia: '2026-09-10',
      forma: 'pix' as const,
      comprovanteNome: null,
      quita: false,
      criadoPor: restritoId,
    })
    const custoProibido = await comoA((tx) =>
      repoCustos.inserir(a.organizacaoId, tx, {
        eventoId: festaProibidaId,
        categoriaId: a.categoriaCustoId,
        pessoaId: null,
        descricao: 'conta de outra festa',
        tipoValor: 'fixo',
        valorOrcadoCentavos: 5_000,
        percentualBps: 0,
        ordem: 0,
        criadoPor: a.usuarioId,
      }),
    )

    await comoR((tx) =>
      repoCustos.inserirPagamento(a.organizacaoId, tx, a.custoId, umPagamento()),
    )
    const naOutraFesta = await comoR((tx) =>
      repoCustos.inserirPagamento(a.organizacaoId, tx, custoProibido, umPagamento()),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(naOutraFesta)).toBe('42501')

    const noFixo = await comoR((tx) =>
      tx.insert(esquema.pagamento).values({
        organizacaoId: a.organizacaoId,
        custoRecorrenteId: a.recorrenteId,
        competencia: '2026-09-01',
        valorCentavos: 1_000,
        dia: '2026-09-10',
      }),
    ).catch((capturado: unknown) => capturado)
    expect(codigoDoErro(noFixo)).toBe('42501')

    await comoA(async (tx) => {
      await tx.delete(esquema.pagamento).where(eq(esquema.pagamento.custoEventoId, a.custoId))
      await repoCustos.excluir(a.organizacaoId, tx, custoProibido)
    })
  })

  it('excluir a organização leva item e livro juntos', async () => {
    const orgId = await semEscopo(async (banco) => {
      const [org] = await banco
        .insert(esquema.organization)
        .values({ name: `Org estoque ${sufixo}`, slug: `org-estoque-${sufixo}` })
        .returning({ id: esquema.organization.id })
      if (!org) throw new Error('não criou organização')
      return org.id
    })
    await comOrg(orgId, async (tx) => {
      const id = await repoEstoque.inserirItem(orgId, tx, {
        nome: 'Cerveja',
        grupo: 'bebida',
        unidade: 'lata',
        custoReferenciaCentavos: null,
        estoqueMinimo: null,
        criadoPor: a.usuarioId,
      })
      await repoEstoque.inserirMovimento(orgId, tx, movimento(id, 'compra', 3))
    })
    await semEscopo((banco) => banco.execute(sql`delete from organization where id = ${orgId}::uuid`))
    const restaram = await semEscopo((banco) =>
      banco.execute(sql`select 1 from organization where id = ${orgId}::uuid`),
    )
    expect(restaram.rows).toHaveLength(0)
  })
})

describe('livro de pagamentos', () => {
  const dados = (valorCentavos: number, forma: 'pix' | 'dinheiro', quita = false) => ({
    valorCentavos,
    dia: '2026-09-10',
    forma,
    comprovanteNome: null,
    quita,
    criadoPor: a.usuarioId,
  })

  async function custoNovo(descricao: string) {
    return comOrg(a.organizacaoId, (tx) =>
      repoCustos.inserir(a.organizacaoId, tx, {
        eventoId: a.eventoId,
        categoriaId: a.categoriaCustoId,
        pessoaId: null,
        descricao,
        tipoValor: 'fixo',
        valorOrcadoCentavos: 100_000,
        percentualBps: 0,
        ordem: 99,
        criadoPor: a.usuarioId,
      }),
    )
  }

  const erroDe = (promessa: Promise<unknown>) =>
    promessa.then(
      () => null,
      (erro: unknown) => {
        const causa = (erro as { cause?: { code?: string }; code?: string })
        return causa.cause?.code ?? causa.code ?? 'sem código'
      },
    )

  it('dois pagamentos ficam os dois, e a linha do custo resume a soma e a última forma', async () => {
    const custoId = await custoNovo('sinal e resto')
    const linha = await comOrg(a.organizacaoId, async (tx) => {
      await repoCustos.inserirPagamento(a.organizacaoId, tx, custoId, dados(40_000, 'pix'))
      await repoCustos.inserirPagamento(a.organizacaoId, tx, custoId, {
        ...dados(60_000, 'dinheiro', true),
        dia: '2026-09-12',
      })
      return repoCustos.porId(a.organizacaoId, tx, custoId)
    })
    expect(linha?.pagamentos.map((item) => item.valorCentavos)).toEqual([40_000, 60_000])
    expect(linha?.valorPagoCentavos).toBe(100_000)
    expect(linha?.formaPagamento).toBe('dinheiro')

    const depois = await comOrg(a.organizacaoId, async (tx) => {
      await repoCustos.excluirQuitacao(a.organizacaoId, tx, custoId)
      return repoCustos.porId(a.organizacaoId, tx, custoId)
    })
    expect(depois?.valorPagoCentavos).toBe(40_000)
    expect(depois?.formaPagamento).toBe('pix')
    await comOrg(a.organizacaoId, (tx) => repoCustos.excluir(a.organizacaoId, tx, custoId))
  })

  it('uma conta se encerra uma vez só', async () => {
    const custoId = await custoNovo('quita duas vezes')
    await comOrg(a.organizacaoId, (tx) =>
      repoCustos.inserirPagamento(a.organizacaoId, tx, custoId, dados(100_000, 'pix', true)),
    )
    const codigo = await erroDe(
      comOrg(a.organizacaoId, (tx) =>
        repoCustos.inserirPagamento(a.organizacaoId, tx, custoId, dados(100_000, 'pix', true)),
      ),
    )
    expect(codigo).toBe('23505')
    await comOrg(a.organizacaoId, (tx) => repoCustos.excluir(a.organizacaoId, tx, custoId))
  })

  it('a organização B não lê nem aponta para a conta da A', async () => {
    const custoId = await custoNovo('conta da A')
    await comOrg(a.organizacaoId, (tx) =>
      repoCustos.inserirPagamento(a.organizacaoId, tx, custoId, dados(10_000, 'pix')),
    )
    const vistos = await comOrg(b.organizacaoId, (tx) => tx.select().from(esquema.pagamento))
    expect(vistos.filter((linha) => linha.custoEventoId === custoId)).toHaveLength(0)

    const codigo = await erroDe(
      comOrg(b.organizacaoId, (tx) =>
        repoCustos.inserirPagamento(b.organizacaoId, tx, custoId, {
          ...dados(10_000, 'pix'),
          criadoPor: b.usuarioId,
        }),
      ),
    )
    expect(codigo).toBe('23503')
    await comOrg(a.organizacaoId, (tx) => repoCustos.excluir(a.organizacaoId, tx, custoId))
  })

  it('o banco recusa conta sem dono, com dois donos e valor zero em custo de evento', async () => {
    const custoId = await custoNovo('checagens')
    const base = {
      organizacaoId: a.organizacaoId,
      valorCentavos: 100,
      dia: '2026-09-10',
    }
    for (const errado of [
      base,
      { ...base, custoEventoId: custoId, custoRecorrenteId: a.recorrenteId, competencia: '2026-09-01' },
      { ...base, custoRecorrenteId: a.recorrenteId, competencia: '2026-09-15' },
      { ...base, custoEventoId: custoId, valorCentavos: 0, quita: true },
    ]) {
      const codigo = await erroDe(
        comOrg(a.organizacaoId, (tx) => tx.insert(esquema.pagamento).values(errado)),
      )
      expect(codigo).toBe('23514')
    }
    await comOrg(a.organizacaoId, (tx) => repoCustos.excluir(a.organizacaoId, tx, custoId))
  })

  it('custo fixo com pagamento não se apaga, e cada organização vê só o próprio livro', async () => {
    await comOrg(a.organizacaoId, (tx) =>
      repoRecorrentes.inserirPagamento(a.organizacaoId, tx, {
        custoRecorrenteId: a.recorrenteId,
        competencia: '2026-09-01',
        valorCentavos: 400_000,
        dia: '2026-09-10',
        forma: 'pix',
        quita: true,
        criadoPor: a.usuarioId,
      }),
    )

    const apagar = await erroDe(
      comOrg(a.organizacaoId, (tx) => repoRecorrentes.excluir(a.organizacaoId, tx, a.recorrenteId)),
    )
    expect(apagar).toBe('23503')

    const daB = await comOrg(b.organizacaoId, (tx) =>
      repoRecorrentes.pagamentosDosFixos(b.organizacaoId, tx),
    )
    expect(daB).toHaveLength(0)
    const daA = await comOrg(a.organizacaoId, (tx) =>
      repoRecorrentes.pagamentosDosFixos(a.organizacaoId, tx),
    )
    expect(daA.map((linha) => linha.competencia)).toEqual(['2026-09-01'])

    const removeuPelaB = await comOrg(b.organizacaoId, (tx) =>
      repoRecorrentes.excluirPagamento(b.organizacaoId, tx, daA[0]?.id ?? ''),
    )
    expect(removeuPelaB).toBe(false)

    const removeu = await comOrg(a.organizacaoId, (tx) =>
      repoRecorrentes.excluirPagamento(a.organizacaoId, tx, daA[0]?.id ?? ''),
    )
    expect(removeu).toBe(true)
  })

  it('o mesmo mês de custo fixo se encerra uma vez só', async () => {
    const dadosDoMes = {
      custoRecorrenteId: a.recorrenteId,
      competencia: '2026-10-01',
      valorCentavos: 400_000,
      dia: '2026-10-10',
      forma: null,
      quita: true,
      criadoPor: a.usuarioId,
    }
    await comOrg(a.organizacaoId, (tx) => repoRecorrentes.inserirPagamento(a.organizacaoId, tx, dadosDoMes))
    const codigo = await erroDe(
      comOrg(a.organizacaoId, (tx) => repoRecorrentes.inserirPagamento(a.organizacaoId, tx, dadosDoMes)),
    )
    expect(codigo).toBe('23505')
    await comOrg(a.organizacaoId, (tx) =>
      tx.delete(esquema.pagamento).where(eq(esquema.pagamento.custoRecorrenteId, a.recorrenteId)),
    )
  })

  it('a ponte transforma a escrita do código antigo em lançamento', async () => {
    const custoId = await custoNovo('código antigo')
    const linha = await comOrg(a.organizacaoId, async (tx) => {
      await tx
        .update(esquema.custoEvento)
        .set({ valorPagoCentavos: 30_000, formaPagamento: 'pix' })
        .where(eq(esquema.custoEvento.id, custoId))
      return repoCustos.porId(a.organizacaoId, tx, custoId)
    })
    expect(linha?.pagamentos.map((item) => item.valorCentavos)).toEqual([30_000])
    expect(linha?.valorPagoCentavos).toBe(30_000)
    await comOrg(a.organizacaoId, (tx) => repoCustos.excluir(a.organizacaoId, tx, custoId))
  })
})

describe('a receber', () => {
  it('só a receita com prazo e sem cair entra na fila, e só na organização dela', async () => {
    await comOrg(a.organizacaoId, (tx) =>
      repoReceitas.atualizar(a.organizacaoId, tx, a.receitaId, {
        recebeEm: '2026-10-14',
        atualizadoPor: a.usuarioId,
      }),
    )

    const daA = await comOrg(a.organizacaoId, (tx) => repoReceitas.aReceber(a.organizacaoId, tx))
    expect(daA.map((linha) => linha.id)).toEqual([a.receitaId])
    expect(daA[0]?.eventoNome).toBe('Festa a')

    const daB = await comOrg(b.organizacaoId, (tx) => repoReceitas.aReceber(b.organizacaoId, tx))
    expect(daB.map((linha) => linha.id)).not.toContain(a.receitaId)

    await comOrg(a.organizacaoId, (tx) =>
      repoReceitas.atualizar(a.organizacaoId, tx, a.receitaId, {
        recebidoEm: '2026-10-15',
        atualizadoPor: a.usuarioId,
      }),
    )
    const depois = await comOrg(a.organizacaoId, (tx) => repoReceitas.aReceber(a.organizacaoId, tx))
    expect(depois).toHaveLength(0)

    await comOrg(a.organizacaoId, (tx) =>
      repoReceitas.atualizar(a.organizacaoId, tx, a.receitaId, {
        recebeEm: null,
        recebidoEm: null,
        atualizadoPor: a.usuarioId,
      }),
    )
  })

  it('duplicar não leva o prazo: a próxima festa ainda não vendeu', async () => {
    const prazoDaCopia = await comOrg(a.organizacaoId, async (tx) => {
      await repoReceitas.atualizar(a.organizacaoId, tx, a.receitaId, {
        recebeEm: '2026-10-14',
        atualizadoPor: a.usuarioId,
      })
      const destino = await repoEventos.inserir(a.organizacaoId, tx, {
        nome: `Cópia do prazo ${sufixo}`,
        dataInicio: new Date('2026-10-18T22:00:00Z'),
        dataFim: new Date('2026-10-19T05:00:00Z'),
        capacidade: 300,
        criadoPor: a.usuarioId,
      })
      await repoEventos.copiarReceitas(a.organizacaoId, tx, a.eventoId, destino, a.usuarioId)
      const [copia] = await repoReceitas.listarDoEvento(a.organizacaoId, tx, destino)
      await repoEventos.excluir(a.organizacaoId, tx, destino)
      await repoReceitas.atualizar(a.organizacaoId, tx, a.receitaId, {
        recebeEm: null,
        atualizadoPor: a.usuarioId,
      })
      return copia?.recebeEm
    })
    expect(prazoDaCopia).toBeNull()
  })
})

describe('excluir evento de vez', () => {
  it('leva custo, pagamento e receita, e o estoque continua no saldo', async () => {
    const { eventoId, itemId } = await comOrg(
      { organizacaoId: a.organizacaoId, usuarioId: a.usuarioId },
      async (tx) => {
        const novo = await repoEventos.inserir(a.organizacaoId, tx, {
          nome: `Para excluir ${sufixo}`,
          dataInicio: new Date('2026-08-07T22:00:00Z'),
          dataFim: new Date('2026-08-08T05:00:00Z'),
          capacidade: 100,
          criadoPor: a.usuarioId,
        })
        const custo = await repoCustos.inserir(a.organizacaoId, tx, {
          eventoId: novo,
          categoriaId: a.categoriaCustoId,
          pessoaId: null,
          descricao: 'cachê da festa excluída',
          tipoValor: 'fixo',
          valorOrcadoCentavos: 10_000,
          percentualBps: 0,
          ordem: 0,
          criadoPor: a.usuarioId,
        })
        await repoCustos.inserirPagamento(a.organizacaoId, tx, custo, {
          valorCentavos: 10_000,
          dia: '2026-08-08',
          forma: 'pix',
          comprovanteNome: null,
          quita: true,
          criadoPor: a.usuarioId,
        })
        await repoReceitas.inserir(a.organizacaoId, tx, {
          eventoId: novo,
          categoriaId: a.categoriaReceitaId,
          descricao: 'ingressos da festa excluída',
          valorPrevistoCentavos: 20_000,
          ordem: 0,
          criadoPor: a.usuarioId,
        })
        const item = await repoEstoque.inserirItem(a.organizacaoId, tx, {
          nome: `Gin ${sufixo}`,
          grupo: 'bebida',
          unidade: 'garrafa',
          custoReferenciaCentavos: null,
          estoqueMinimo: null,
          criadoPor: a.usuarioId,
        })
        for (const [tipo, quantidade, festa] of [
          ['compra', 10, null],
          ['uso', -4, novo],
          ['sobra', 1, novo],
        ] as const) {
          await repoEstoque.inserirMovimento(a.organizacaoId, tx, {
            itemId: item,
            tipo,
            quantidade,
            eventoId: festa,
            dia: '2026-08-08',
            observacao: null,
            criadoPor: a.usuarioId,
          })
        }
        await repoEventos.excluir(a.organizacaoId, tx, novo)
        return { eventoId: novo, itemId: item }
      },
    )

    const depois = await comOrg(a.organizacaoId, async (tx) => ({
      custos: await repoCustos.listarDoEvento(a.organizacaoId, tx, eventoId),
      receitas: await repoReceitas.listarDoEvento(a.organizacaoId, tx, eventoId),
      itens: await repoEstoque.listarItens(a.organizacaoId, tx),
    }))
    expect(depois.custos).toHaveLength(0)
    expect(depois.receitas).toHaveLength(0)
    expect(depois.itens.find((item) => item.id === itemId)?.saldo).toBe(7)

    const orfaos = await semEscopo((banco) =>
      banco.execute(sql`
        select count(*)::int as total from pagamento p
        where p.custo_evento_id is not null
          and not exists (select 1 from custo_evento c where c.id = p.custo_evento_id)
      `),
    )
    expect((orfaos.rows[0] as { total: number }).total).toBe(0)
  })

  it('a organização B não exclui o evento da A', async () => {
    const removeu = await comOrg(b.organizacaoId, (tx) =>
      repoEventos.excluir(b.organizacaoId, tx, a.eventoId),
    )
    expect(removeu).toBe(false)
  })
})

/**
 * A feature que a especificação declara não cortável, contra o banco de verdade.
 *
 * As cópias são SQL escrito à mão, e o typecheck não enxerga coluna dentro de
 * template. `copiarReceitas` seguiu citando `eh_bilheteria` depois de a coluna
 * sair (migration 0004), `copiarCampanha` somava parâmetro sem tipo a uma data, e
 * todo "Duplicar" falhava sem que nenhum teste passasse por aqui.
 */
describe('duplicar evento', () => {
  it('copia custo, receita e campanha, com o plano e sem o que já aconteceu', async () => {
    const copia = await comOrg(a.organizacaoId, async (tx) => {
      await tx
        .update(esquema.receitaEvento)
        .set({ canalId: a.canalId, valorRealizadoCentavos: 900_000 })
        .where(eq(esquema.receitaEvento.id, a.receitaId))

      const destino = await repoEventos.inserir(a.organizacaoId, tx, {
        nome: `Cópia ${sufixo}`,
        dataInicio: new Date('2026-09-18T22:00:00Z'),
        dataFim: new Date('2026-09-19T05:00:00Z'),
        capacidade: 300,
        criadoPor: a.usuarioId,
      })
      await tx
        .update(esquema.custoEvento)
        .set({ dataVencimento: '2026-09-14' })
        .where(eq(esquema.custoEvento.id, a.custoId))
      const custos = await repoEventos.copiarCustos(a.organizacaoId, tx, a.eventoId, destino, a.usuarioId, 7)
      const receitas = await repoEventos.copiarReceitas(a.organizacaoId, tx, a.eventoId, destino, a.usuarioId)
      const campanha = await repoEventos.copiarCampanha(a.organizacaoId, tx, a.eventoId, destino, 7, a.usuarioId)
      const linhas = await repoReceitas.listarDoEvento(a.organizacaoId, tx, destino)
      const custosDaCopia = await repoCustos.listarDoEvento(a.organizacaoId, tx, destino)
      await tx
        .update(esquema.receitaEvento)
        .set({ canalId: null, valorRealizadoCentavos: null })
        .where(eq(esquema.receitaEvento.id, a.receitaId))
      await tx
        .update(esquema.custoEvento)
        .set({ dataVencimento: null })
        .where(eq(esquema.custoEvento.id, a.custoId))
      await repoEventos.excluir(a.organizacaoId, tx, destino)
      return { custos, receitas, campanha, linhas, custosDaCopia }
    })

    expect(copia.custosDaCopia[0]?.dataVencimento).toBe('2026-09-21')
    expect(copia.custos).toBeGreaterThan(0)
    expect(copia.receitas).toBeGreaterThan(0)
    expect(copia.campanha.campanhaCopiada).toBe(true)
    expect(copia.linhas[0]?.valorPrevistoCentavos).toBe(1_000_000)
    expect(copia.linhas[0]?.valorRealizadoCentavos).toBeNull()
    expect(copia.linhas[0]?.canalId).toBe(a.canalId)
  })
})

/**
 * Guarda-corpo do próprio teste.
 *
 * Sem isto, um módulo novo entra no projeto com repository descoberto e o CI
 * continua verde — que é exatamente como um vazamento chega em produção.
 */
describe('cobertura', () => {
  const REPOSITORIES_COBERTOS = [
    'categorias/repository/categoria.repo.ts',
    'canais/repository/canal.repo.ts',
    'pessoas/repository/pessoa.repo.ts',
    'eventos/repository/evento.repo.ts',
    'custos/repository/custo.repo.ts',
    'receitas/repository/receita.repo.ts',
    'organizacao/repository/organizacao.repo.ts',
    'recorrentes/repository/recorrente.repo.ts',
    'cronograma/repository/cronograma.repo.ts',
    'locais/repository/local.repo.ts',
    'auditoria/repository/auditoria.repo.ts',
    'organizacao/repository/acesso.repo.ts',
    'estoque/repository/estoque.repo.ts',
  ]

  it('todo repository do projeto está coberto por este teste', () => {
    const raiz = resolve(process.cwd(), 'src/modules')
    const encontrados: string[] = []

    for (const modulo of readdirSync(raiz, { withFileTypes: true })) {
      if (!modulo.isDirectory()) continue
      const pasta = resolve(raiz, modulo.name, 'repository')
      if (!existsSync(pasta)) continue
      for (const arquivo of readdirSync(pasta)) {
        if (arquivo.endsWith('.ts')) {
          encontrados.push(`${modulo.name}/repository/${arquivo}`)
        }
      }
    }

    expect(encontrados.sort()).toEqual([...REPOSITORIES_COBERTOS].sort())
  })
})
