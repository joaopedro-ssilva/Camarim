/**
 * Seed de desenvolvimento (seção 9 da especificação).
 *
 * Cria uma organização de exemplo com categorias e canais padrão, cinco
 * pessoas, três eventos passados com custos e receitas preenchidos e um evento
 * futuro. Sem isso não dá para desenvolver dashboard nenhum: gráfico com dado
 * inventado na hora mente sobre como a tela vai se comportar de verdade.
 *
 * `npm run db:seed`
 *
 * Idempotente: rodar de novo não duplica. Só roda contra banco local, a menos
 * que CONFIRMAR_SEED=sim seja passado explicitamente.
 *
 * Nota de arquitetura: este script escreve pelo Drizzle direto, sem passar
 * pelos services. É deliberado — service começa por `getContextoOrg()`, que
 * exige uma sessão HTTP que um script de linha de comando não tem. Em troca,
 * ele carrega a responsabilidade de setar `app.organizacao_id` (via `comOrg`)
 * como a aplicação faria, senão o RLS recusa cada INSERT.
 */
import './env'
import { bancoEhLocal } from './env'
import { eq } from 'drizzle-orm'

if (!bancoEhLocal() && process.env.CONFIRMAR_SEED !== 'sim') {
  console.error(
    'Recusado: DATABASE_URL não aponta para localhost.\n' +
      'Para semear outro banco, rode com CONFIRMAR_SEED=sim.',
  )
  process.exit(1)
}

const { db, pool } = await import('../src/db/index')
const { comOrg, semEscopo } = await import('../src/db/escopo')
const esquema = await import('../src/db/schema')
const { auth } = await import('../src/lib/auth')
const { localParaUtc, somarDias, hojeISO } = await import('../src/lib/dates')

const EMAIL = 'demo@camarim.local'
const SENHA = 'camarim123'
const NOME_ORG = 'Produtora Meia-Noite'
const TIMEZONE = 'America/Sao_Paulo'

/** Valores em centavos, escritos como reais x 100 para o script ficar legível. */
const reais = (valor: number): number => Math.round(valor * 100)

async function garantirUsuario(): Promise<string> {
  const existentes = await semEscopo((banco) =>
    banco.select({ id: esquema.user.id }).from(esquema.user).where(eq(esquema.user.email, EMAIL)),
  )
  const jaExiste = existentes[0]
  if (jaExiste) {
    console.log(`→ usuário ${EMAIL} já existe`)
    return jaExiste.id
  }

  // Passa pelo Better Auth para a senha ser gravada com o mesmo hash da
  // aplicação. Escrever direto na tabela produziria uma conta que não entra.
  await auth.api.signUpEmail({
    body: { name: 'Demo', email: EMAIL, password: SENHA },
  })

  // A verificação de e-mail é obrigatória em produção; no seed, marcamos como
  // verificado para o desenvolvedor conseguir entrar sem caixa de entrada.
  await semEscopo((banco) =>
    banco.update(esquema.user).set({ emailVerified: true }).where(eq(esquema.user.email, EMAIL)),
  )

  const criados = await semEscopo((banco) =>
    banco.select({ id: esquema.user.id }).from(esquema.user).where(eq(esquema.user.email, EMAIL)),
  )
  const criado = criados[0]
  if (!criado) throw new Error('não consegui criar o usuário de demonstração')
  console.log(`→ usuário ${EMAIL} criado`)
  return criado.id
}

async function garantirOrganizacao(usuarioId: string): Promise<string> {
  const existentes = await semEscopo((banco) =>
    banco
      .select({ id: esquema.organization.id })
      .from(esquema.organization)
      .where(eq(esquema.organization.name, NOME_ORG)),
  )
  let organizacaoId = existentes[0]?.id ?? null

  if (organizacaoId) {
    console.log(`→ organização "${NOME_ORG}" já existe`)
  } else {
    const criadas = await semEscopo((banco) =>
      banco
        .insert(esquema.organization)
        .values({ name: NOME_ORG, slug: 'produtora-meia-noite' })
        .returning({ id: esquema.organization.id }),
    )
    const criada = criadas[0]
    if (!criada) throw new Error('não consegui criar a organização')
    organizacaoId = criada.id

    await semEscopo((banco) =>
      banco
        .insert(esquema.member)
        .values({ organizationId: organizacaoId!, userId: usuarioId, role: 'owner' }),
    )
    console.log(`→ organização "${NOME_ORG}" criada`)
  }

  // Fora do if de propósito: cada etapa do seed se conserta sozinha. Uma
  // execução que morreu no meio não pode deixar a organização sem perfil, e o
  // desenvolvedor não deveria precisar descobrir isso lendo o script.
  //
  // `perfil_organizacao` é tabela de dados e TEM RLS: precisa do contexto de
  // organização setado, senão o Postgres recusa o INSERT (erro 42501). As
  // tabelas do Better Auth acima não têm RLS, por isso vão em `semEscopo`.
  await comOrg(organizacaoId, (tx) =>
    tx
      .insert(esquema.perfilOrganizacao)
      .values({ organizacaoId: organizacaoId!, nomeFantasia: NOME_ORG, timezone: TIMEZONE })
      .onConflictDoNothing(),
  )

  return organizacaoId
}

const CATEGORIAS_CUSTO = [
  'Atração',
  'Equipe',
  'Estrutura',
  'Segurança',
  'Bebida',
  'Marketing',
  'Locação',
  'Taxas',
]
const CATEGORIAS_RECEITA = ['Bilheteria', 'Bar', 'Camarote', 'Aniversário', 'Patrocínio']
const CANAIS = ['Instagram', 'Stories', 'TikTok', 'WhatsApp']

const PESSOAS = [
  { nome: 'Bia Marques', tipos: ['dj'], valor: reais(2500), instagram: 'biamarques' },
  { nome: 'DJ Noronha', tipos: ['dj'], valor: reais(1800), instagram: 'djnoronha' },
  { nome: 'Rafa Coelho', tipos: ['promoter'], valor: reais(600), instagram: 'rafacoelho' },
  { nome: 'Som & Luz Produções', tipos: ['fornecedor'], valor: reais(3200), instagram: null },
  { nome: 'Equipe de Bar', tipos: ['equipe'], valor: reais(1400), instagram: null },
]

async function principal(): Promise<void> {
  const usuarioId = await garantirUsuario()
  const organizacaoId = await garantirOrganizacao(usuarioId)

  await comOrg(organizacaoId, async (tx) => {
    const jaTemEvento = await tx
      .select({ id: esquema.evento.id })
      .from(esquema.evento)
      .limit(1)
    if (jaTemEvento.length > 0) {
      console.log('→ já existem eventos; nada a semear')
      return
    }

    // ---- cadastros globais -------------------------------------------------
    const categorias = new Map<string, string>()
    for (const [indice, nome] of CATEGORIAS_CUSTO.entries()) {
      const [linha] = await tx
        .insert(esquema.categoria)
        .values({
          organizacaoId,
          nome,
          natureza: 'custo',
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.categoria.id })
      if (linha) categorias.set(`custo:${nome}`, linha.id)
    }
    for (const [indice, nome] of CATEGORIAS_RECEITA.entries()) {
      const [linha] = await tx
        .insert(esquema.categoria)
        .values({
          organizacaoId,
          nome,
          natureza: 'receita',
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.categoria.id })
      if (linha) categorias.set(`receita:${nome}`, linha.id)
    }

    for (const [indice, nome] of CANAIS.entries()) {
      await tx.insert(esquema.canalPost).values({
        organizacaoId,
        nome,
        ordem: indice,
        criadoPor: usuarioId,
        atualizadoPor: usuarioId,
      })
    }

    const pessoas = new Map<string, string>()
    for (const pessoa of PESSOAS) {
      const [linha] = await tx
        .insert(esquema.pessoa)
        .values({
          organizacaoId,
          nome: pessoa.nome,
          tipos: pessoa.tipos,
          instagram: pessoa.instagram,
          valorPadraoCentavos: pessoa.valor,
          telefone: '11999990000',
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.pessoa.id })
      if (linha) pessoas.set(pessoa.nome, linha.id)
    }

    console.log(
      `→ ${categorias.size} categorias, ${CANAIS.length} canais e ${pessoas.size} pessoas`,
    )

    // ---- eventos -----------------------------------------------------------
    const categoriaId = (chave: string): string => {
      const id = categorias.get(chave)
      if (!id) throw new Error(`categoria ${chave} não encontrada`)
      return id
    }

    const hoje = hojeISO(TIMEZONE)

    /**
     * Três sextas passadas e uma futura. Todas atravessando a meia-noite: é o
     * caso real do produto, e um seed que só tem evento "das 14h às 18h" esconde
     * exatamente o bug de fuso que a especificação manda evitar.
     */
    const ocorrencias = [
      { rotuloDias: -21, nome: 'Sexta Baile · edição 12', pagantes: 312, cortesias: 38 },
      { rotuloDias: -14, nome: 'Sexta Baile · edição 13', pagantes: 268, cortesias: 41 },
      { rotuloDias: -7, nome: 'Sexta Baile · edição 14', pagantes: 355, cortesias: 33 },
      { rotuloDias: 7, nome: 'Sexta Baile · edição 15', pagantes: null, cortesias: null },
    ]

    for (const ocorrencia of ocorrencias) {
      const dia = somarDias(hoje, ocorrencia.rotuloDias)
      const diaSeguinte = somarDias(dia, 1)
      const passado = ocorrencia.pagantes !== null

      const [criado] = await tx
        .insert(esquema.evento)
        .values({
          organizacaoId,
          nome: ocorrencia.nome,
          local: 'Galpão 7',
          dataInicio: localParaUtc(`${dia}T22:00`, TIMEZONE),
          dataFim: localParaUtc(`${diaSeguinte}T05:00`, TIMEZONE),
          capacidade: 450,
          status: passado ? 'realizado' : 'confirmado',
          percentualImposto: '6.00',
          publicoPagante: ocorrencia.pagantes,
          publicoCortesia: ocorrencia.cortesias,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.evento.id })
      if (!criado) throw new Error('não consegui criar o evento')

      // Variação de ±15% entre edições, para o gráfico não sair uma reta.
      const fator = 1 + (ocorrencia.rotuloDias / 100) * 0.8

      const custos = [
        {
          categoria: 'custo:Atração',
          pessoa: 'Bia Marques',
          descricao: 'cachê headliner',
          orcado: reais(2500),
          realizado: passado ? reais(2500) : null,
          pago: passado,
        },
        {
          categoria: 'custo:Atração',
          pessoa: 'DJ Noronha',
          descricao: 'cachê abertura',
          orcado: reais(1800),
          realizado: passado ? reais(1800) : null,
          pago: passado,
        },
        {
          categoria: 'custo:Estrutura',
          pessoa: 'Som & Luz Produções',
          descricao: 'som e iluminação',
          orcado: reais(3200),
          realizado: passado ? reais(3400) : null,
          pago: passado,
        },
        {
          categoria: 'custo:Segurança',
          pessoa: null,
          descricao: 'equipe de segurança',
          orcado: reais(1600),
          realizado: passado ? reais(1600) : null,
          pago: passado,
        },
        {
          categoria: 'custo:Equipe',
          pessoa: 'Equipe de Bar',
          descricao: 'bartenders e apoio',
          orcado: reais(1400),
          realizado: passado ? reais(1500) : null,
          pago: passado,
        },
        {
          categoria: 'custo:Marketing',
          pessoa: 'Rafa Coelho',
          descricao: 'impulsionamento e panfletagem',
          orcado: reais(900),
          realizado: passado ? reais(870) : null,
          // Uma conta em aberto no evento mais recente, para a tela de contas a
          // pagar ter o que mostrar.
          pago: passado && ocorrencia.rotuloDias < -7,
        },
        {
          categoria: 'custo:Locação',
          pessoa: null,
          descricao: 'locação do galpão',
          orcado: reais(4000),
          realizado: passado ? reais(4000) : null,
          pago: passado,
        },
      ]

      for (const [indice, custo] of custos.entries()) {
        await tx.insert(esquema.custoEvento).values({
          organizacaoId,
          eventoId: criado.id,
          categoriaId: categoriaId(custo.categoria),
          pessoaId: custo.pessoa ? (pessoas.get(custo.pessoa) ?? null) : null,
          descricao: custo.descricao,
          tipoValor: 'fixo',
          valorOrcadoCentavos: custo.orcado,
          valorRealizadoCentavos: custo.realizado,
          statusPagamento: custo.pago ? 'pago' : 'pendente',
          dataVencimento: somarDias(dia, 3),
          dataPagamento: custo.pago ? somarDias(dia, 2) : null,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
      }

      // Um custo percentual: o produtor leva 10% da receita bruta.
      await tx.insert(esquema.custoEvento).values({
        organizacaoId,
        eventoId: criado.id,
        categoriaId: categoriaId('custo:Taxas'),
        pessoaId: pessoas.get('Rafa Coelho') ?? null,
        descricao: 'comissão do produtor (10% da receita)',
        tipoValor: 'percentual',
        valorOrcadoCentavos: 0,
        percentual: '10.00',
        statusPagamento: passado ? 'pago' : 'pendente',
        dataPagamento: passado ? somarDias(dia, 2) : null,
        ordem: custos.length,
        criadoPor: usuarioId,
        atualizadoPor: usuarioId,
      })

      const receitas = [
        {
          categoria: 'receita:Bilheteria',
          descricao: 'ingressos',
          bilheteria: true,
          previsto: reais(Math.round(18_000 * fator)),
          realizado: passado ? reais(Math.round((ocorrencia.pagantes ?? 0) * 58)) : null,
        },
        {
          categoria: 'receita:Bar',
          descricao: 'consumo de bar',
          bilheteria: false,
          previsto: reais(Math.round(9_000 * fator)),
          realizado: passado ? reais(Math.round(9_400 * fator)) : null,
        },
        {
          categoria: 'receita:Camarote',
          descricao: 'camarotes',
          bilheteria: false,
          previsto: reais(3_000),
          realizado: passado ? reais(2_600) : null,
        },
        {
          categoria: 'receita:Patrocínio',
          descricao: 'patrocínio de bebida',
          bilheteria: false,
          previsto: reais(2_500),
          realizado: passado ? reais(2_500) : null,
        },
      ]

      for (const [indice, receita] of receitas.entries()) {
        await tx.insert(esquema.receitaEvento).values({
          organizacaoId,
          eventoId: criado.id,
          categoriaId: categoriaId(receita.categoria),
          descricao: receita.descricao,
          ehBilheteria: receita.bilheteria,
          valorPrevistoCentavos: receita.previsto,
          valorRealizadoCentavos: receita.realizado,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
      }

      console.log(`→ evento "${ocorrencia.nome}" com 8 custos e 4 receitas`)
    }

    // ---- custos recorrentes ------------------------------------------------
    // O que a produtora paga com festa ou sem festa. São eles que fazem a
    // apuração mensal discordar da soma dos resultados dos eventos — e essa
    // discordância é justamente o que a tela Mensal existe para mostrar.
    const RECORRENTES = [
      { categoria: 'custo:Taxas', descricao: 'Contabilidade', valor: 890, dia: 10, desde: -180 },
      { categoria: 'custo:Locação', descricao: 'Aluguel da sala', valor: 2_400, dia: 5, desde: -240 },
      { categoria: 'custo:Marketing', descricao: 'Assinatura de design', valor: 189, dia: 20, desde: -90 },
    ] as const

    for (const recorrente of RECORRENTES) {
      await tx.insert(esquema.custoRecorrente).values({
        organizacaoId,
        categoriaId: categoriaId(recorrente.categoria),
        descricao: recorrente.descricao,
        valorCentavos: reais(recorrente.valor),
        diaVencimento: recorrente.dia,
        vigenciaInicio: somarDias(hoje, recorrente.desde),
        criadoPor: usuarioId,
        atualizadoPor: usuarioId,
      })
    }

    console.log(`→ ${RECORRENTES.length} custos recorrentes`)
  })

  console.log('\n✓ seed pronto')
  console.log(`  entre com: ${EMAIL} / ${SENHA}`)
}

try {
  await principal()
} catch (erro) {
  console.error('✗ falha no seed:', erro)
  process.exitCode = 1
} finally {
  await pool.end()
  void db
}
