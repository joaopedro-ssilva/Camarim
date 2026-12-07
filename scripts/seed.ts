/**
 * Seed de demonstração (seção 9 da especificação).
 *
 * Cria a organização de exemplo com o MÍNIMO que mostra cada recurso uma vez:
 * sete eventos — um por situação, mais o histórico que o comparativo precisa —,
 * seis pessoas, dois locais e duas contas fixas. Cada linha está ali para
 * responder "onde eu vejo isso?", e não para fazer volume.
 *
 * `npm run db:seed`                  semeia se a organização ainda está vazia
 * `npm run db:seed -- --repopular`   APAGA os dados da organização demo e semeia de novo
 *
 * Só roda contra banco local, a menos que CONFIRMAR_SEED=sim seja passado
 * explicitamente. O `--repopular` só alcança a organização do usuário demo:
 * as outras organizações do mesmo banco ficam intactas, pelo `where` e pelo RLS.
 *
 * Nota de arquitetura: este script escreve pelo Drizzle direto, sem passar
 * pelos services. É deliberado — service começa por `getContextoOrg()`, que
 * exige uma sessão HTTP que um script de linha de comando não tem. Em troca,
 * ele carrega a responsabilidade de setar `app.organizacao_id` (via `comOrg`)
 * como a aplicação faria, senão o RLS recusa cada INSERT.
 */
import './env'
import { bancoEhLocal } from './env'
import { and, desc, eq } from 'drizzle-orm'

if (!bancoEhLocal() && process.env.CONFIRMAR_SEED !== 'sim') {
  console.error(
    'Recusado: DATABASE_URL não aponta para localhost.\n' +
      'Para semear outro banco, rode com CONFIRMAR_SEED=sim.',
  )
  process.exit(1)
}

const REPOPULAR = process.argv.includes('--repopular')

const { db, pool } = await import('../src/db/index')
const { comOrg, semEscopo } = await import('../src/db/escopo')
const esquema = await import('../src/db/schema')
const { auth } = await import('../src/lib/auth')
const { dataISODeInstante, localParaUtc, somarDias, hojeISO } = await import('../src/lib/dates')
const { bpsDePercentual } = await import('../src/lib/money')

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
  // Pela FILIAÇÃO do usuário demo, e não pelo nome: a organização pode ter sido
  // renomeada na tela de configurações, e procurar pelo nome antigo criaria uma
  // segunda — ou, com `--repopular`, apagaria os dados da organização errada.
  const existentes = await semEscopo((banco) =>
    banco
      .select({ id: esquema.organization.id, nome: esquema.organization.name })
      .from(esquema.member)
      .innerJoin(esquema.organization, eq(esquema.organization.id, esquema.member.organizationId))
      .where(eq(esquema.member.userId, usuarioId)),
  )
  if (existentes.length > 1) {
    throw new Error(
      `o usuário ${EMAIL} participa de ${existentes.length} organizações; ` +
        'não dá para saber qual é a de demonstração',
    )
  }
  let organizacaoId = existentes[0]?.id ?? null

  if (organizacaoId) {
    console.log(`→ organização "${existentes[0]?.nome}" já existe`)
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

// ---------------------------------------------------------------------------
// Cadastros globais
// ---------------------------------------------------------------------------

/**
 * Categoria de custo e onde ela aparece: no evento, no custo fixo mensal, ou
 * nos dois. Uma de cada, para o filtro de uso do cadastro ter o que mostrar.
 */
const CATEGORIAS_CUSTO: ReadonlyArray<{ nome: string; uso: 'evento' | 'fixo' | 'ambos' }> = [
  { nome: 'Atração', uso: 'evento' },
  { nome: 'Estrutura', uso: 'evento' },
  { nome: 'Equipe', uso: 'evento' },
  { nome: 'Bebida', uso: 'evento' },
  { nome: 'Divulgação', uso: 'evento' },
  { nome: 'Locação', uso: 'ambos' },
  { nome: 'Administrativo', uso: 'fixo' },
]

/**
 * Categoria de receita, e qual delas é BILHETERIA.
 *
 * Só ingresso conta: é o que divide por público para dar ticket médio, e o que
 * ESCALA com lotação no ponto de equilíbrio.
 */
const CATEGORIAS_RECEITA: ReadonlyArray<{ nome: string; bilheteria: boolean }> = [
  { nome: 'Bilheteria', bilheteria: true },
  { nome: 'Bar', bilheteria: false },
  { nome: 'Camarote', bilheteria: false },
  { nome: 'Patrocínio', bilheteria: false },
]

/** Canais de VENDA: de onde vem o pagante, e quanto cada um cobra. */
const CANAIS_DE_VENDA: ReadonlyArray<{ nome: string; taxa: string }> = [
  { nome: 'Ingresso online', taxa: '8.00' },
  { nome: 'Lista de promoter', taxa: '10.00' },
]

/** Canais de DIVULGAÇÃO, um com @ e um com telefone — as duas formas de contato. */
const CANAIS_DE_DIVULGACAO: ReadonlyArray<{
  nome: string
  instagram: string | null
  telefone: string | null
}> = [
  { nome: 'Instagram', instagram: 'sextabaile', telefone: null },
  { nome: 'WhatsApp', instagram: null, telefone: '11999990000' },
]

/**
 * A capacidade aqui é a LOTAÇÃO FÍSICA do lugar; a do evento pode ser menor
 * (o Sexta Baile opera o galpão com 450), e por isso são campos diferentes.
 */
const LOCAIS: ReadonlyArray<{
  nome: string
  endereco: string
  capacidade: number
  observacoes: string | null
}> = [
  {
    nome: 'Galpão 7',
    endereco: 'Rua das Oficinas, 740 — Barra Funda, São Paulo',
    capacidade: 600,
    observacoes: 'Carga e descarga pela lateral até 22h.',
  },
  {
    nome: 'Praia Clube',
    endereco: 'Estrada do Lago, km 4 — Represa',
    capacidade: 400,
    observacoes: 'Só evento diurno: o som para às 23h por alvará.',
  },
]

/** Seis pessoas, cobrindo os quatro tipos. */
const PESSOAS: ReadonlyArray<{
  nome: string
  tipos: string[]
  valor: number
  instagram: string | null
  chavePix: string | null
}> = [
  { nome: 'Bia Marques', tipos: ['dj'], valor: 2500, instagram: 'biamarques', chavePix: 'bia@biamarques.com' },
  { nome: 'DJ Noronha', tipos: ['dj'], valor: 1500, instagram: 'djnoronha', chavePix: '11988887777' },
  { nome: 'Rafa Coelho', tipos: ['promoter'], valor: 600, instagram: 'rafacoelho', chavePix: null },
  { nome: 'Equipe de Bar', tipos: ['equipe'], valor: 1400, instagram: null, chavePix: null },
  { nome: 'Som & Luz Produções', tipos: ['fornecedor'], valor: 3000, instagram: null, chavePix: null },
  { nome: 'Distribuidora Gelada', tipos: ['fornecedor'], valor: 2500, instagram: null, chavePix: null },
]

/**
 * O que a produtora paga com festa ou sem festa — aparece só na tela Mensal. A vigência
 * começa no mês da festa mais antiga (ver o insert): começando antes, os meses sem festa
 * apareciam no Mensal só com aluguel e contador, todos no vermelho.
 */
const RECORRENTES = [
  { categoria: 'Locação', descricao: 'Aluguel do escritório', valor: 1800, dia: 5 },
  { categoria: 'Administrativo', descricao: 'Contabilidade', valor: 600, dia: 10 },
] as const

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------

const HORA = {
  noturna: { inicio: '22:00', fim: '05:00', viraODia: true },
  diurna: { inicio: '16:00', fim: '23:00', viraODia: false },
} as const

type FormaPagamento = 'pix' | 'transferencia' | 'dinheiro' | 'cartao' | 'boleto'

interface Custo {
  categoria: string
  pessoa?: string
  descricao: string
  /** Em reais. Ignorado quando há `percentual`. */
  orcado: number
  /** Em reais. Ausente = ainda não realizado. */
  realizado?: number
  /** Presente = custo percentual sobre a receita bruta. */
  percentual?: string
  /** Vencimento em dias a partir do evento. Padrão: 3. */
  vence?: number
  /** Presente = conta QUITADA por esta forma. */
  pago?: FormaPagamento
  /** Dia do pagamento, em dias a partir do evento. Padrão: 2 na quitada, -2 no parcial. */
  pagoEm?: number
  /** Em reais: o que já saiu do caixa numa conta que segue em aberto. */
  parcial?: number
  /** Só o nome do arquivo — upload está fora do escopo. */
  comprovante?: string
}

interface Receita {
  categoria: string
  descricao: string
  /** Em reais. */
  previsto: number
  /** Em reais. Ausente = ainda não recebido. */
  realizado?: number
  canal?: string
  /** Comprador ou anotação fazem da receita uma VENDA EXTERNA. */
  comprador?: string
  observacoes?: string
}

interface Post {
  /** Dias a partir do evento (negativo = antes). */
  dias: number
  hora: string
  canal: string
  titulo: string
  status: 'planejado' | 'publicado' | 'cancelado'
}

interface EventoDeExemplo {
  nome: string
  /** null = a cor é derivada do nome. */
  cor: string | null
  local: string
  capacidade: number | null
  status: 'rascunho' | 'planejado' | 'confirmado' | 'realizado' | 'cancelado'
  /** Dias a partir de hoje. Negativo = passado. */
  dias: number
  horario: (typeof HORA)[keyof typeof HORA]
  pagantes?: number
  cortesias?: number
  custos: Custo[]
  receitas: Receita[]
  campanha?: { nome: string; comecaEm: number; posts: Post[] }
}

/**
 * Sete eventos, cada um com um papel.
 *
 * | evento                     | situação   | o que mostra                                    |
 * |----------------------------|------------|-------------------------------------------------|
 * | Sexta Baile · edição 1     | realizado  | tudo pago, lucro pequeno — a base do histórico  |
 * | Sexta Baile · edição 2     | realizado  | lucro maior, vendas externas, contas em aberto  |
 * | Domingo Solar · edição 1   | realizado  | PREJUÍZO e conta vencida                        |
 * | Sexta Baile · edição 3     | confirmado | orçamento, sinal pago, campanha de divulgação   |
 * | Domingo Solar · edição 2   | cancelado  | fica fora de toda agregação                     |
 * | Baile de Aniversário       | planejado  | só orçado, cor escolhida à mão                  |
 * | Verão no Lago              | rascunho   | quase vazio                                     |
 *
 * As três edições do Sexta Baile repetem as mesmas linhas de propósito: é o
 * que um evento duplicado do anterior produz, e é o que torna o comparativo
 * legível — muda o número, não a estrutura.
 *
 * Os números são escritos à mão, sem sorteio: a bilheteria realizada é sempre
 * pagantes × ticket (R$ 50 no Sexta Baile, R$ 40 no Domingo Solar), senão o
 * ticket médio da tela não fecharia com a bilheteria da mesma linha.
 *
 * As datas (-30, -18, -4, +8) fazem todo mês sair POSITIVO, no Início e no Mensal, em
 * qualquer dia em que o seed rode: o prejuízo do Domingo Solar (-18) só cai num mês que
 * também tem uma Sexta Baile com lucro, e o mês corrente sempre tem uma festa com lucro,
 * apurada ou orçada. Antes (-34, -4, -13), rodado no começo do mês, o mês corrente era o
 * prejuízo sozinho — e a demonstração abria no vermelho.
 */
const EVENTOS: EventoDeExemplo[] = [
  {
    nome: 'Sexta Baile · edição 1',
    cor: null,
    local: 'Galpão 7',
    capacidade: 450,
    status: 'realizado',
    dias: -30,
    horario: HORA.noturna,
    pagantes: 280,
    cortesias: 35,
    custos: [
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê principal', orcado: 2500, realizado: 2500, pago: 'pix' },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê abertura', orcado: 1500, realizado: 1500, pago: 'pix' },
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'som e iluminação', orcado: 3000, realizado: 3200, pago: 'transferencia' },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bartenders e apoio', orcado: 1400, realizado: 1400, pago: 'dinheiro' },
      { categoria: 'Bebida', pessoa: 'Distribuidora Gelada', descricao: 'carga de bebida', orcado: 2500, realizado: 2700, pago: 'boleto' },
      { categoria: 'Locação', descricao: 'locação do galpão', orcado: 4000, realizado: 4000, pago: 'transferencia' },
      { categoria: 'Divulgação', pessoa: 'Rafa Coelho', descricao: 'comissão do promoter', orcado: 0, percentual: '10.00', pago: 'pix' },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', previsto: 15000, realizado: 14000, canal: 'Ingresso online' },
      { categoria: 'Bar', descricao: 'consumo de bar', previsto: 8000, realizado: 7400 },
      { categoria: 'Patrocínio', descricao: 'patrocínio de bebida', previsto: 2000, realizado: 2000 },
    ],
  },
  {
    nome: 'Sexta Baile · edição 2',
    cor: null,
    local: 'Galpão 7',
    capacidade: 450,
    status: 'realizado',
    dias: -4,
    horario: HORA.noturna,
    pagantes: 360,
    cortesias: 40,
    custos: [
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê principal', orcado: 2500, realizado: 2500, pago: 'pix' },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê abertura', orcado: 1500, realizado: 1500, pago: 'pix' },
      // Pagamento PARCIAL e já vencido: metade saiu, o resto segue em aberto.
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'som e iluminação', orcado: 3000, realizado: 3000, parcial: 1500 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bartenders e apoio', orcado: 1400, realizado: 1500, pago: 'dinheiro' },
      { categoria: 'Bebida', pessoa: 'Distribuidora Gelada', descricao: 'carga de bebida', orcado: 2500, realizado: 3100, vence: 20 },
      { categoria: 'Locação', descricao: 'locação do galpão', orcado: 4000, realizado: 4000, pago: 'transferencia', comprovante: 'comprovante-galpao-edicao-2.pdf' },
      { categoria: 'Divulgação', pessoa: 'Rafa Coelho', descricao: 'comissão do promoter', orcado: 0, percentual: '10.00', vence: 15 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', previsto: 15000, realizado: 18000, canal: 'Ingresso online' },
      { categoria: 'Bar', descricao: 'consumo de bar', previsto: 8000, realizado: 9800 },
      { categoria: 'Patrocínio', descricao: 'patrocínio de bebida', previsto: 2000, realizado: 2000 },
      // Vendas externas: fechadas por fora do ingresso, com nome e contexto.
      {
        categoria: 'Camarote',
        descricao: 'Camarote 4 pessoas',
        previsto: 1200,
        realizado: 1200,
        canal: 'Lista de promoter',
        comprador: 'Ana Prado',
        observacoes: 'Lista: Ana, Léo, Bel e +1. Fechou no direct, pix adiantado.',
      },
      {
        categoria: 'Camarote',
        descricao: 'Camarote aniversário 10 pessoas',
        previsto: 900,
        realizado: 900,
        canal: 'Lista de promoter',
        comprador: 'Rafa Menezes',
        observacoes: 'Aniversário da irmã. Levou combo de bebida junto. Chega 23h.',
      },
    ],
  },
  {
    // O prejuízo: sem um evento de margem negativa, o rosa de `--critico`
    // nunca aparece e a regra de cor da seção 8 fica sem verificação em tela.
    nome: 'Domingo Solar · edição 1',
    cor: null,
    local: 'Praia Clube',
    capacidade: 300,
    status: 'realizado',
    dias: -18,
    horario: HORA.diurna,
    pagantes: 110,
    cortesias: 30,
    custos: [
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê residente', orcado: 1500, realizado: 1500, pago: 'pix', pagoEm: 1 },
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'som de open air', orcado: 2600, realizado: 2600 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bar e copa', orcado: 1000, realizado: 1000, pago: 'dinheiro', pagoEm: 0 },
      { categoria: 'Bebida', pessoa: 'Distribuidora Gelada', descricao: 'chope e drinks', orcado: 2000, realizado: 1800, pago: 'boleto', pagoEm: 1 },
      { categoria: 'Locação', descricao: 'locação do clube', orcado: 2500, realizado: 2500, vence: 12 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', previsto: 9000, realizado: 4400, canal: 'Ingresso online' },
      { categoria: 'Bar', descricao: 'consumo de bar', previsto: 5000, realizado: 2600 },
    ],
  },
  {
    nome: 'Sexta Baile · edição 3',
    cor: null,
    local: 'Galpão 7',
    capacidade: 450,
    status: 'confirmado',
    dias: 8,
    horario: HORA.noturna,
    custos: [
      // Sinal de 40% adiantado; o resto vence no dia da festa.
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê principal', orcado: 2500, parcial: 1000, pagoEm: -10, vence: 0 },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê abertura', orcado: 1500 },
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'som e iluminação', orcado: 3000 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bartenders e apoio', orcado: 1400 },
      { categoria: 'Bebida', pessoa: 'Distribuidora Gelada', descricao: 'carga de bebida', orcado: 2500, vence: 20 },
      // Metade da locação adiantada para segurar a data. Sinal é PAGO, não valor final:
      // com valor final numa festa futura, `temRealizado` vira verdadeiro, a festa conta
      // como apurada antes de acontecer (receita zero, custo de R$ 4.000) e o Início
      // mostrava o mês no vermelho.
      { categoria: 'Locação', descricao: 'locação do galpão', orcado: 4000, parcial: 2000, pagoEm: -10, vence: 0, comprovante: 'comprovante-galpao-edicao-3.pdf' },
      { categoria: 'Divulgação', pessoa: 'Rafa Coelho', descricao: 'comissão do promoter', orcado: 0, percentual: '10.00', vence: 15 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', previsto: 16000, canal: 'Ingresso online' },
      { categoria: 'Bar', descricao: 'consumo de bar', previsto: 9000 },
      { categoria: 'Patrocínio', descricao: 'patrocínio de bebida', previsto: 2000 },
    ],
    campanha: {
      nome: 'Divulgação da edição 3',
      comecaEm: -14,
      posts: [
        { dias: -13, hora: '19:00', canal: 'Instagram', titulo: 'Anúncio da data', status: 'publicado' },
        { dias: -11, hora: '12:00', canal: 'WhatsApp', titulo: 'Lista aberta no grupo', status: 'publicado' },
        { dias: -9, hora: '19:00', canal: 'Instagram', titulo: 'Atração: Bia Marques', status: 'publicado' },
        { dias: -6, hora: '19:00', canal: 'Instagram', titulo: 'Vídeo da edição 2', status: 'planejado' },
        { dias: -5, hora: '18:00', canal: 'Instagram', titulo: 'Sorteio de ingressos', status: 'cancelado' },
        { dias: -3, hora: '12:00', canal: 'WhatsApp', titulo: 'Último lote', status: 'planejado' },
        { dias: -1, hora: '20:00', canal: 'Instagram', titulo: 'É amanhã', status: 'planejado' },
      ],
    },
  },
  {
    // Cancelado: tem que ficar FORA de toda agregação (seção 7). Sem um no
    // seed, essa regra nunca é exercitada em tela.
    nome: 'Domingo Solar · edição 2',
    cor: null,
    local: 'Praia Clube',
    capacidade: 300,
    status: 'cancelado',
    dias: 24,
    horario: HORA.diurna,
    custos: [
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê residente', orcado: 1500 },
      { categoria: 'Locação', descricao: 'locação do clube', orcado: 2500 },
    ],
    receitas: [{ categoria: 'Bilheteria', descricao: 'ingressos', previsto: 9000, canal: 'Ingresso online' }],
  },
  {
    nome: 'Baile de Aniversário',
    cor: 'violeta',
    local: 'Galpão 7',
    capacidade: 600,
    status: 'planejado',
    dias: 37,
    horario: HORA.noturna,
    custos: [
      { categoria: 'Atração', descricao: 'atração nacional (a definir)', orcado: 12000 },
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê abertura', orcado: 2500 },
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'palco, som e LED', orcado: 7000 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'equipe ampliada', orcado: 2500 },
      { categoria: 'Bebida', pessoa: 'Distribuidora Gelada', descricao: 'carga dobrada', orcado: 6000 },
      { categoria: 'Locação', descricao: 'locação do galpão', orcado: 5000 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', previsto: 36000, canal: 'Ingresso online' },
      { categoria: 'Bar', descricao: 'consumo de bar', previsto: 18000 },
      { categoria: 'Camarote', descricao: 'camarotes', previsto: 6000 },
      { categoria: 'Patrocínio', descricao: 'patrocínio de bebida', previsto: 5000 },
    ],
  },
  {
    nome: 'Verão no Lago',
    cor: null,
    local: 'Praia Clube',
    capacidade: null,
    status: 'rascunho',
    dias: 73,
    horario: HORA.diurna,
    custos: [{ categoria: 'Locação', descricao: 'locação do clube', orcado: 2500 }],
    receitas: [],
  },
]

async function principal(): Promise<void> {
  const usuarioId = await garantirUsuario()
  const organizacaoId = await garantirOrganizacao(usuarioId)

  await comOrg(organizacaoId, async (tx) => {
    if (REPOPULAR) {
      // Filhos antes dos pais, e cadastros por último: custo, receita e post
      // seguram categoria, pessoa, local e canal com `restrict`. Tudo dentro da
      // mesma transação do seed — se a carga nova falhar, a antiga volta.
      await tx.delete(esquema.movimentoEstoque).where(eq(esquema.movimentoEstoque.organizacaoId, organizacaoId))
      await tx.delete(esquema.itemEstoque).where(eq(esquema.itemEstoque.organizacaoId, organizacaoId))
      await tx.delete(esquema.postPlanejado).where(eq(esquema.postPlanejado.organizacaoId, organizacaoId))
      await tx.delete(esquema.campanha).where(eq(esquema.campanha.organizacaoId, organizacaoId))
      await tx.delete(esquema.custoEvento).where(eq(esquema.custoEvento.organizacaoId, organizacaoId))
      await tx.delete(esquema.receitaEvento).where(eq(esquema.receitaEvento.organizacaoId, organizacaoId))
      await tx.delete(esquema.evento).where(eq(esquema.evento.organizacaoId, organizacaoId))
      await tx.delete(esquema.custoRecorrente).where(eq(esquema.custoRecorrente.organizacaoId, organizacaoId))
      await tx.delete(esquema.pessoa).where(eq(esquema.pessoa.organizacaoId, organizacaoId))
      await tx.delete(esquema.categoria).where(eq(esquema.categoria.organizacaoId, organizacaoId))
      await tx.delete(esquema.local).where(eq(esquema.local.organizacaoId, organizacaoId))
      await tx.delete(esquema.canalPost).where(eq(esquema.canalPost.organizacaoId, organizacaoId))
      console.log('→ dados anteriores da organização demo apagados')
    } else {
      const jaTemEvento = await tx.select({ id: esquema.evento.id }).from(esquema.evento).limit(1)
      if (jaTemEvento.length > 0) {
        console.log('→ já existem eventos; nada a semear (use --repopular para refazer)')
        return
      }
    }

    // ---- cadastros globais -------------------------------------------------
    const categorias = new Map<string, string>()
    for (const [indice, dados] of CATEGORIAS_CUSTO.entries()) {
      const [linha] = await tx
        .insert(esquema.categoria)
        .values({
          organizacaoId,
          nome: dados.nome,
          natureza: 'custo',
          uso: dados.uso,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.categoria.id })
      if (linha) categorias.set(`custo:${dados.nome}`, linha.id)
    }
    for (const [indice, dados] of CATEGORIAS_RECEITA.entries()) {
      const [linha] = await tx
        .insert(esquema.categoria)
        .values({
          organizacaoId,
          nome: dados.nome,
          natureza: 'receita',
          ehBilheteria: dados.bilheteria,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.categoria.id })
      if (linha) categorias.set(`receita:${dados.nome}`, linha.id)
    }

    const canais = new Map<string, string>()
    for (const [indice, dados] of CANAIS_DE_VENDA.entries()) {
      const [linha] = await tx
        .insert(esquema.canalPost)
        .values({
          organizacaoId,
          nome: dados.nome,
          tipo: 'venda',
          taxaBps: bpsDePercentual(dados.taxa),
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.canalPost.id })
      if (linha) canais.set(dados.nome, linha.id)
    }
    for (const [indice, dados] of CANAIS_DE_DIVULGACAO.entries()) {
      const [linha] = await tx
        .insert(esquema.canalPost)
        .values({
          organizacaoId,
          nome: dados.nome,
          tipo: 'divulgacao',
          instagram: dados.instagram,
          telefone: dados.telefone,
          ordem: CANAIS_DE_VENDA.length + indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.canalPost.id })
      if (linha) canais.set(dados.nome, linha.id)
    }

    const locais = new Map<string, string>()
    for (const [indice, dados] of LOCAIS.entries()) {
      const [linha] = await tx
        .insert(esquema.local)
        .values({
          organizacaoId,
          nome: dados.nome,
          endereco: dados.endereco,
          capacidade: dados.capacidade,
          observacoes: dados.observacoes,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.local.id })
      if (linha) locais.set(dados.nome, linha.id)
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
          chavePix: pessoa.chavePix,
          valorPadraoCentavos: reais(pessoa.valor),
          telefone: '11999990000',
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.pessoa.id })
      if (linha) pessoas.set(pessoa.nome, linha.id)
    }

    console.log(
      `→ ${categorias.size} categorias, ${canais.size} canais, ${locais.size} locais e ${pessoas.size} pessoas`,
    )

    // Nome errado numa linha de exemplo tem que quebrar o seed, não gravar null.
    const buscar = (mapa: Map<string, string>, chave: string, oQue: string): string => {
      const id = mapa.get(chave)
      if (!id) throw new Error(`${oQue} "${chave}" não encontrado`)
      return id
    }

    // ---- eventos -----------------------------------------------------------
    const hoje = hojeISO(TIMEZONE)
    let custosCriados = 0
    let receitasCriadas = 0
    let postsCriados = 0

    for (const exemplo of EVENTOS) {
      const dia = somarDias(hoje, exemplo.dias)
      const diaDoFim = exemplo.horario.viraODia ? somarDias(dia, 1) : dia

      const [criado] = await tx
        .insert(esquema.evento)
        .values({
          organizacaoId,
          nome: exemplo.nome,
          cor: exemplo.cor,
          localId: buscar(locais, exemplo.local, 'local'),
          dataInicio: localParaUtc(`${dia}T${exemplo.horario.inicio}`, TIMEZONE),
          dataFim: localParaUtc(`${diaDoFim}T${exemplo.horario.fim}`, TIMEZONE),
          capacidade: exemplo.capacidade,
          status: exemplo.status,
          publicoPagante: exemplo.pagantes ?? null,
          publicoCortesia: exemplo.cortesias ?? null,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.evento.id })
      if (!criado) throw new Error(`não consegui criar "${exemplo.nome}"`)

      for (const [indice, custo] of exemplo.custos.entries()) {
        const ehPercentual = custo.percentual !== undefined
        const quitado = custo.pago !== undefined
        const realizado = custo.realizado !== undefined ? reais(custo.realizado) : null

        // Conta quitada guarda o total que saiu; conta em aberto guarda só o
        // parcial. Percentual fica sem valor pago: o devido dele sai da
        // receita, calculada na tela.
        const valorPago = ehPercentual
          ? null
          : quitado
            ? (realizado ?? reais(custo.orcado))
            : custo.parcial !== undefined
              ? reais(custo.parcial)
              : null

        const [custoCriado] = await tx.insert(esquema.custoEvento).values({
          organizacaoId,
          eventoId: criado.id,
          categoriaId: buscar(categorias, `custo:${custo.categoria}`, 'categoria'),
          pessoaId: custo.pessoa ? buscar(pessoas, custo.pessoa, 'pessoa') : null,
          descricao: custo.descricao,
          tipoValor: ehPercentual ? 'percentual' : 'fixo',
          valorOrcadoCentavos: ehPercentual ? 0 : reais(custo.orcado),
          valorRealizadoCentavos: ehPercentual ? null : realizado,
          // Em custo fixo o campo fica no padrão (zero); o seed escreve '10.00'
          // por legibilidade e a coluna guarda pontos-base.
          ...(custo.percentual !== undefined && { percentualBps: bpsDePercentual(custo.percentual) }),
          statusPagamento: quitado ? 'pago' : 'pendente',
          dataVencimento: somarDias(dia, custo.vence ?? 3),
          dataPagamento: quitado ? somarDias(dia, custo.pagoEm ?? 2) : null,
          // Forma e percentual pago sem lançamento: o gatilho do livro só escreve
          // quando há pagamento, e o custo percentual quitado não tem valor.
          formaPagamento: custo.pago ?? null,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        }).returning({ id: esquema.custoEvento.id })
        if (custoCriado && valorPago !== null && valorPago > 0) {
          // O dinheiro entra pelo livro; `valor_pago_centavos` é o resumo dele.
          await tx.insert(esquema.pagamento).values({
            organizacaoId,
            custoEventoId: custoCriado.id,
            valorCentavos: valorPago,
            dia: somarDias(dia, custo.pagoEm ?? (quitado ? 2 : -2)),
            forma: custo.pago ?? 'pix',
            comprovanteNome: custo.comprovante ?? null,
            quita: quitado,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
        }
        custosCriados += 1
      }

      for (const [indice, receita] of exemplo.receitas.entries()) {
        await tx.insert(esquema.receitaEvento).values({
          organizacaoId,
          eventoId: criado.id,
          categoriaId: buscar(categorias, `receita:${receita.categoria}`, 'categoria'),
          descricao: receita.descricao,
          comprador: receita.comprador ?? null,
          observacoes: receita.observacoes ?? null,
          canalId: receita.canal ? buscar(canais, receita.canal, 'canal') : null,
          valorPrevistoCentavos: reais(receita.previsto),
          valorRealizadoCentavos: receita.realizado !== undefined ? reais(receita.realizado) : null,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        receitasCriadas += 1
      }

      if (exemplo.campanha) {
        const [campanha] = await tx
          .insert(esquema.campanha)
          .values({
            organizacaoId,
            eventoId: criado.id,
            nome: exemplo.campanha.nome,
            dataInicio: somarDias(dia, exemplo.campanha.comecaEm),
            dataFim: dia,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
          .returning({ id: esquema.campanha.id })
        if (!campanha) throw new Error(`não consegui criar a campanha de "${exemplo.nome}"`)

        for (const post of exemplo.campanha.posts) {
          await tx.insert(esquema.postPlanejado).values({
            organizacaoId,
            campanhaId: campanha.id,
            canalId: buscar(canais, post.canal, 'canal'),
            dataHora: localParaUtc(`${somarDias(dia, post.dias)}T${post.hora}`, TIMEZONE),
            titulo: post.titulo,
            status: post.status,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
          postsCriados += 1
        }
      }

      console.log(`→ "${exemplo.nome}" (${exemplo.status})`)
    }

    console.log(
      `→ ${EVENTOS.length} eventos, ${custosCriados} custos, ${receitasCriadas} receitas e ${postsCriados} posts`,
    )

    // ---- custos recorrentes ------------------------------------------------
    // São eles que fazem a apuração mensal discordar da soma dos resultados
    // dos eventos — e essa discordância é o que a tela Mensal existe para
    // mostrar.
    const festaMaisAntiga = somarDias(hoje, Math.min(...EVENTOS.map((evento) => evento.dias)))
    const inicioDaVigencia = `${festaMaisAntiga.slice(0, 7)}-01`
    for (const recorrente of RECORRENTES) {
      await tx.insert(esquema.custoRecorrente).values({
        organizacaoId,
        categoriaId: buscar(categorias, `custo:${recorrente.categoria}`, 'categoria'),
        descricao: recorrente.descricao,
        valorCentavos: reais(recorrente.valor),
        diaVencimento: recorrente.dia,
        vigenciaInicio: inicioDaVigencia,
        criadoPor: usuarioId,
        atualizadoPor: usuarioId,
      })
    }

    console.log(`→ ${RECORRENTES.length} custos recorrentes`)

    // ---- estoque -----------------------------------------------------------
    // Um item abaixo do mínimo e um sem estoque, para as três situações da tela
    // existirem, e a folha da festa realizada mais recente preenchida.
    const [ultimaRealizada] = await tx
      .select({ id: esquema.evento.id, dataInicio: esquema.evento.dataInicio })
      .from(esquema.evento)
      .where(and(eq(esquema.evento.organizacaoId, organizacaoId), eq(esquema.evento.status, 'realizado')))
      .orderBy(desc(esquema.evento.dataInicio))
      .limit(1)
    const diaDaFesta = ultimaRealizada
      ? dataISODeInstante(ultimaRealizada.dataInicio, TIMEZONE)
      : somarDias(hoje, -14)
    const ITENS_DE_ESTOQUE = [
      { nome: 'Vodca 1L', grupo: 'bebida', unidade: 'garrafa', preco: 62.9, minimo: 6, comprou: 24, levou: 18, sobrou: 5 },
      { nome: 'Gin 750ml', grupo: 'bebida', unidade: 'garrafa', preco: 79.9, minimo: 4, comprou: 8, levou: 8, sobrou: 1 },
      { nome: 'Cerveja lata 350ml', grupo: 'bebida', unidade: 'fardo', preco: 42, minimo: 5, comprou: 30, levou: 22, sobrou: 3 },
      { nome: 'Energético 250ml', grupo: 'bebida', unidade: 'caixa', preco: 96, minimo: null, comprou: 6, levou: 6, sobrou: 0 },
      { nome: 'Copo descartável 400ml', grupo: 'descartavel', unidade: 'pacote', preco: 18.5, minimo: 10, comprou: 40, levou: 12, sobrou: 2 },
      { nome: 'Pulseira de acesso', grupo: 'outro', unidade: 'pacote', preco: null, minimo: null, comprou: 5, levou: 0, sobrou: 0 },
    ] as const
    for (const dados of ITENS_DE_ESTOQUE) {
      const [item] = await tx
        .insert(esquema.itemEstoque)
        .values({
          organizacaoId,
          nome: dados.nome,
          grupo: dados.grupo,
          unidade: dados.unidade,
          custoReferenciaCentavos: dados.preco === null ? null : reais(dados.preco),
          estoqueMinimo: dados.minimo,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.itemEstoque.id })
      if (!item) throw new Error(`não consegui criar o item "${dados.nome}"`)
      const base = { organizacaoId, itemId: item.id, criadoPor: usuarioId, atualizadoPor: usuarioId }
      await tx.insert(esquema.movimentoEstoque).values({
        ...base,
        tipo: 'compra',
        quantidade: dados.comprou,
        dia: somarDias(diaDaFesta, -3),
      })
      if (ultimaRealizada && dados.levou > 0) {
        await tx.insert(esquema.movimentoEstoque).values({
          ...base,
          tipo: 'uso',
          quantidade: -dados.levou,
          eventoId: ultimaRealizada.id,
          dia: diaDaFesta,
        })
      }
      if (ultimaRealizada && dados.sobrou > 0) {
        await tx.insert(esquema.movimentoEstoque).values({
          ...base,
          tipo: 'sobra',
          quantidade: dados.sobrou,
          eventoId: ultimaRealizada.id,
          dia: diaDaFesta,
        })
      }
    }
    console.log(`→ ${ITENS_DE_ESTOQUE.length} itens de estoque`)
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
