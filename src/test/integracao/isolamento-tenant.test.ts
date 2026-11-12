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
