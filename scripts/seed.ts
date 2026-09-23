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
  'Conteúdo',
  'Taxas',
]
/**
 * Categoria de receita, e quais delas são BILHETERIA.
 *
 * A marca virou propriedade da categoria (ver `db/schema/cadastros.ts`), então
 * é aqui que ela se declara — uma vez, e não em cada uma das 50 receitas.
 *
 * Só ingresso conta: é o que divide por público para dar ticket médio, e o que
 * ESCALA com lotação no ponto de equilíbrio. Bar e camarote crescem com o
 * público também, mas não por cabeça paga, e patrocínio não cresce nada.
 */
const CATEGORIAS_RECEITA: ReadonlyArray<{ nome: string; bilheteria: boolean }> = [
  { nome: 'Bilheteria', bilheteria: true },
  { nome: 'Bar', bilheteria: false },
  { nome: 'Camarote', bilheteria: false },
  { nome: 'Aniversário', bilheteria: false },
  { nome: 'Patrocínio', bilheteria: false },
]
const CANAIS = ['Instagram', 'Stories', 'TikTok', 'WhatsApp']

/**
 * Canais de VENDA (design system, tela Canais): de onde vem o pagante, e
 * quanto cada um cobra. A bilheteria realizada entra pelo ingresso online e a
 * venda externa pela lista de promoter — é o que dá à tela de canais o que
 * mostrar.
 */
const CANAIS_DE_VENDA: ReadonlyArray<{ nome: string; taxa: string }> = [
  { nome: 'Ingresso online', taxa: '8.00' },
  { nome: 'Bilheteria na porta', taxa: '0.00' },
  { nome: 'Lista de promoter', taxa: '10.00' },
]

/** Categorias de custo que também servem ao custo fixo mensal. */
const USADAS_NO_FIXO = new Set(['Locação', 'Taxas', 'Marketing'])

/**
 * Os locais onde as festas acontecem.
 *
 * Com endereço porque é o que o produtor manda para DJ, fornecedor e público —
 * e hoje ele procura isso no WhatsApp. A capacidade aqui é a LOTAÇÃO FÍSICA do
 * lugar; a do evento pode ser menor, e por isso são campos diferentes.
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
    observacoes: 'Carga e descarga pela lateral até 22h. Gerador próprio.',
  },
  {
    nome: 'Arena Cubo',
    endereco: 'Av. Marginal, 9000 — Santo Amaro, São Paulo',
    capacidade: 1200,
    observacoes: 'Exige brigada e ambulância acima de 800 pessoas.',
  },
  {
    nome: 'Praia Clube',
    endereco: 'Estrada do Lago, km 4 — Represa',
    capacidade: 400,
    observacoes: 'Só evento diurno: som tem que parar às 23h por alvará.',
  },
  {
    nome: 'Bar do Léo',
    endereco: 'Rua Aurora, 118 — Centro',
    capacidade: 250,
    observacoes: null,
  },
]

/**
 * Doze pessoas, cobrindo os quatro tipos.
 *
 * Vale mais que cinco por um motivo de tela: a coluna "Pessoa" da grade e o
 * filtro de cadastros só revelam problema de largura e de ordenação com nome
 * curto e nome comprido no mesmo lugar. "MC Tigrão" e "Estrutura Norte
 * Locações" lado a lado mostram o que quatro nomes parecidos escondem.
 */
const PESSOAS = [
  { nome: 'Bia Marques', tipos: ['dj'], valor: reais(2500), instagram: 'biamarques' },
  { nome: 'DJ Noronha', tipos: ['dj'], valor: reais(1800), instagram: 'djnoronha' },
  { nome: 'Selma Dub', tipos: ['dj'], valor: reais(3200), instagram: 'selmadub' },
  { nome: 'MC Tigrão', tipos: ['dj'], valor: reais(1200), instagram: 'mctigrao' },
  { nome: 'Rafa Coelho', tipos: ['promoter'], valor: reais(600), instagram: 'rafacoelho' },
  { nome: 'Juca Prado', tipos: ['promoter'], valor: reais(500), instagram: 'jucaprado' },
  {
    nome: 'Som & Luz Produções',
    tipos: ['fornecedor'],
    valor: reais(3200),
    instagram: null,
  },
  {
    nome: 'Estrutura Norte Locações',
    tipos: ['fornecedor'],
    valor: reais(5200),
    instagram: null,
  },
  { nome: 'Segurança Alfa', tipos: ['fornecedor'], valor: reais(1600), instagram: null },
  { nome: 'Bar do Léo', tipos: ['fornecedor'], valor: reais(2100), instagram: 'bardoleo' },
  { nome: 'Equipe de Bar', tipos: ['equipe'], valor: reais(1400), instagram: null },
  { nome: 'Lia Torres', tipos: ['equipe'], valor: reais(700), instagram: 'liatorres.foto' },
]

/**
 * As festas do catálogo, cada uma com o próprio modelo de custo e receita.
 *
 * ## Por que cinco festas diferentes, e não quinze edições da mesma
 *
 * A seed anterior tinha só "Sexta Baile · edição 12..15". Quatro linhas com o
 * mesmo nome, mesmo local, mesma capacidade e mesmo orçamento escondem
 * exatamente o que o produto existe para mostrar: qual festa dá dinheiro. O
 * comparativo virava quatro barras iguais, a cor de identidade derivada do nome
 * dava a MESMA cor para tudo (o hash ignora dígitos de propósito), e nenhuma
 * tela era testada com nome longo, margem negativa ou evento cancelado.
 *
 * Agora há cinco séries com portes e vocações diferentes — e uma que dá
 * prejuízo, porque a regra de cor da seção 8 diz que margem negativa é a
 * informação mais importante da tela e isso não se verifica sem uma.
 *
 * ## Sem Math.random, de propósito
 *
 * Toda variação sai de `jitter()`, que é determinístico. Seed aleatória produz
 * um dashboard diferente a cada execução, e aí nenhuma captura de tela serve de
 * referência e nenhum bug de cálculo é reproduzível.
 */
const HORA = {
  noturna: { inicio: '22:00', fim: '05:00', viraODia: true },
  madrugada: { inicio: '23:00', fim: '06:00', viraODia: true },
  diurna: { inicio: '16:00', fim: '23:00', viraODia: false },
  cedo: { inicio: '21:00', fim: '02:00', viraODia: true },
} as const

interface ModeloDeCusto {
  categoria: string
  pessoa: string | null
  descricao: string
  valor: number
  /** Presente = custo percentual sobre a receita bruta, e `valor` é ignorado. */
  percentual?: string
}

interface ModeloDeReceita {
  categoria: string
  descricao: string
  bilheteria: boolean
  valor: number
}

/**
 * Venda externa: a que foi feita por fora da plataforma de ingresso.
 *
 * Existe na seed porque a aba Vendas externas mostra as receitas que têm
 * COMPRADOR ou ANOTAÇÃO — e sem nenhuma no banco a aba nasce vazia e ninguém
 * descobre que ela existe, nem consegue julgar o desenho dela.
 *
 * São entradas individuais de propósito: três camarotes vendidos separadamente,
 * e não uma linha "camarotes R$ 3.000". É essa a diferença que o dono do produto
 * pediu — cada venda com nome e contexto.
 */
interface ModeloDeVenda {
  categoria: string
  descricao: string
  comprador: string
  observacoes: string
  valor: number
}

interface Ocorrencia {
  /** Dias a partir de hoje. Negativo = passado, e passado vira "realizado". */
  dias: number
  sufixo: string
  pagantes: number | null
  cortesias: number | null
  /** Só para o evento cancelado, que precisa ficar fora das agregações. */
  cancelado?: boolean
}

interface Festa {
  nome: string
  /** null = a cor é derivada do nome. Duas escolhidas à mão, para provar as duas vias. */
  cor: string | null
  local: string
  capacidade: number
  imposto: string
  horario: (typeof HORA)[keyof typeof HORA]
  ocorrencias: Ocorrencia[]
  custos: ModeloDeCusto[]
  receitas: ModeloDeReceita[]
  /** Vendas externas, lançadas só na ocorrência mais recente já realizada. */
  vendas?: ModeloDeVenda[]
}

const FESTAS: Festa[] = [
  {
    nome: 'Sexta Baile',
    cor: null,
    local: 'Galpão 7',
    capacidade: 450,
    imposto: '6.00',
    horario: HORA.noturna,
    ocorrencias: [
      { dias: -21, sufixo: ' · edição 12', pagantes: 312, cortesias: 38 },
      { dias: -14, sufixo: ' · edição 13', pagantes: 268, cortesias: 41 },
      { dias: -7, sufixo: ' · edição 14', pagantes: 355, cortesias: 33 },
      { dias: 7, sufixo: ' · edição 15', pagantes: null, cortesias: null },
    ],
    custos: [
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê headliner', valor: 2500 },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê abertura', valor: 1800 },
      {
        categoria: 'Estrutura',
        pessoa: 'Som & Luz Produções',
        descricao: 'som e iluminação',
        valor: 3200,
      },
      {
        categoria: 'Segurança',
        pessoa: 'Segurança Alfa',
        descricao: 'equipe de segurança',
        valor: 1600,
      },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bartenders e apoio', valor: 1400 },
      { categoria: 'Bebida', pessoa: 'Bar do Léo', descricao: 'reposição de bebida', valor: 2100 },
      {
        categoria: 'Marketing',
        pessoa: 'Rafa Coelho',
        descricao: 'impulsionamento e panfletagem',
        valor: 900,
      },
      { categoria: 'Locação', pessoa: null, descricao: 'locação do galpão', valor: 4000 },
      {
        categoria: 'Taxas',
        pessoa: 'Rafa Coelho',
        descricao: 'comissão do produtor',
        valor: 0,
        percentual: '10.00',
      },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', bilheteria: true, valor: 18000 },
      { categoria: 'Bar', descricao: 'consumo de bar', bilheteria: false, valor: 9000 },
      { categoria: 'Camarote', descricao: 'camarotes', bilheteria: false, valor: 3000 },
      { categoria: 'Patrocínio', descricao: 'patrocínio de bebida', bilheteria: false, valor: 2500 },
    ],
    vendas: [
      {
        categoria: 'Camarote',
        descricao: 'Camarote 4 pessoas',
        comprador: 'Ana Prado',
        observacoes: 'Lista: Ana, Léo, Bel e +1. Fechou no direct, pix adiantado.',
        valor: 1200,
      },
      {
        categoria: 'Aniversário',
        descricao: 'Pacote aniversário 10 pessoas',
        comprador: 'Rafa Menezes',
        observacoes: 'Aniversário da irmã. Levou combo de bebida junto, adiantado no pix. Chega 23h.',
        valor: 900,
      },
    ],
  },
  {
    nome: 'Baile da Meia-Noite',
    cor: 'violeta',
    local: 'Arena Cubo',
    capacidade: 900,
    imposto: '8.00',
    horario: HORA.madrugada,
    ocorrencias: [
      { dias: -45, sufixo: ' · abril', pagantes: 742, cortesias: 64 },
      { dias: -16, sufixo: ' · maio', pagantes: 688, cortesias: 71 },
      { dias: 21, sufixo: ' · junho', pagantes: null, cortesias: null },
    ],
    custos: [
      { categoria: 'Atração', pessoa: 'Selma Dub', descricao: 'cachê nacional', valor: 12000 },
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê abertura', valor: 2500 },
      {
        categoria: 'Estrutura',
        pessoa: 'Estrutura Norte Locações',
        descricao: 'palco, som e LED',
        valor: 9800,
      },
      {
        categoria: 'Segurança',
        pessoa: 'Segurança Alfa',
        descricao: 'segurança e brigada',
        valor: 4200,
      },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'equipe ampliada', valor: 3600 },
      { categoria: 'Bebida', pessoa: 'Bar do Léo', descricao: 'carga de bebida', valor: 7400 },
      { categoria: 'Marketing', pessoa: 'Juca Prado', descricao: 'mídia paga', valor: 3200 },
      { categoria: 'Conteúdo', pessoa: 'Lia Torres', descricao: 'foto e vídeo', valor: 1400 },
      { categoria: 'Locação', pessoa: null, descricao: 'locação da arena', valor: 11000 },
      {
        categoria: 'Taxas',
        pessoa: null,
        descricao: 'ECAD e alvarás',
        valor: 2800,
      },
      {
        categoria: 'Taxas',
        pessoa: 'Juca Prado',
        descricao: 'comissão do produtor',
        valor: 0,
        percentual: '8.00',
      },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', bilheteria: true, valor: 62000 },
      { categoria: 'Bar', descricao: 'consumo de bar', bilheteria: false, valor: 28000 },
      { categoria: 'Camarote', descricao: 'camarotes e mesas', bilheteria: false, valor: 14000 },
      {
        categoria: 'Patrocínio',
        descricao: 'patrocínio de energético',
        bilheteria: false,
        valor: 9000,
      },
    ],
  },
  {
    nome: 'Domingo Solar',
    cor: 'ambar',
    local: 'Praia Clube',
    capacidade: 300,
    imposto: '6.00',
    horario: HORA.diurna,
    ocorrencias: [
      { dias: -30, sufixo: ' · #4', pagantes: 241, cortesias: 22 },
      { dias: 14, sufixo: ' · #5', pagantes: null, cortesias: null },
    ],
    custos: [
      { categoria: 'Atração', pessoa: 'MC Tigrão', descricao: 'cachê convidado', valor: 1200 },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê residente', valor: 1800 },
      {
        categoria: 'Estrutura',
        pessoa: 'Som & Luz Produções',
        descricao: 'som de open air',
        valor: 2600,
      },
      { categoria: 'Segurança', pessoa: 'Segurança Alfa', descricao: 'portaria', valor: 1100 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'bar e copa', valor: 1200 },
      { categoria: 'Bebida', pessoa: 'Bar do Léo', descricao: 'chope e drinks', valor: 3100 },
      { categoria: 'Marketing', pessoa: 'Rafa Coelho', descricao: 'divulgação local', valor: 700 },
      { categoria: 'Conteúdo', pessoa: 'Lia Torres', descricao: 'cobertura de foto', valor: 700 },
      { categoria: 'Locação', pessoa: null, descricao: 'locação do clube', valor: 2800 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', bilheteria: true, valor: 11000 },
      { categoria: 'Bar', descricao: 'consumo de bar', bilheteria: false, valor: 7200 },
      { categoria: 'Aniversário', descricao: 'pacotes de aniversário', bilheteria: false, valor: 2400 },
    ],
  },
  {
    nome: 'Quarta Universitária',
    cor: null,
    local: 'Bar do Léo',
    capacidade: 250,
    imposto: '6.00',
    horario: HORA.cedo,
    /*
     * Esta série existe para dar PREJUÍZO.
     *
     * Sem um evento de margem negativa, o vermelho de `--critico` nunca aparece
     * e a regra de cor da seção 8 — "se todo lucro brilha, a margem negativa
     * deixa de saltar" — fica sem verificação em tela.
     */
    ocorrencias: [
      { dias: -10, sufixo: ' · 21/05', pagantes: 128, cortesias: 44 },
      { dias: -3, sufixo: ' · 28/05', pagantes: 96, cortesias: 51 },
      { dias: 4, sufixo: ' · 04/06', pagantes: null, cortesias: null },
    ],
    custos: [
      { categoria: 'Atração', pessoa: 'MC Tigrão', descricao: 'cachê da noite', valor: 1200 },
      { categoria: 'Estrutura', pessoa: 'Som & Luz Produções', descricao: 'som básico', valor: 900 },
      { categoria: 'Segurança', pessoa: 'Segurança Alfa', descricao: 'dois seguranças', valor: 800 },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'dois bartenders', valor: 600 },
      { categoria: 'Bebida', pessoa: 'Bar do Léo', descricao: 'bebida de promoção', valor: 2400 },
      { categoria: 'Marketing', pessoa: 'Juca Prado', descricao: 'lista e divulgação', valor: 500 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', bilheteria: true, valor: 3600 },
      { categoria: 'Bar', descricao: 'consumo de bar', bilheteria: false, valor: 2900 },
    ],
  },
  {
    nome: 'Aniversário da Casa',
    cor: null,
    local: 'Galpão 7',
    capacidade: 1200,
    imposto: '8.00',
    horario: HORA.madrugada,
    ocorrencias: [
      { dias: -60, sufixo: ' · 8 anos', pagantes: 1080, cortesias: 120 },
      // Cancelado: tem que ficar FORA de toda agregação (seção 7). Sem um no
      // seed, essa regra nunca é exercitada em tela.
      { dias: 35, sufixo: ' · prévia', pagantes: null, cortesias: null, cancelado: true },
    ],
    custos: [
      { categoria: 'Atração', pessoa: 'Selma Dub', descricao: 'headliner nacional', valor: 24000 },
      { categoria: 'Atração', pessoa: 'Bia Marques', descricao: 'cachê convidada', valor: 3500 },
      { categoria: 'Atração', pessoa: 'DJ Noronha', descricao: 'cachê abertura', valor: 1800 },
      {
        categoria: 'Estrutura',
        pessoa: 'Estrutura Norte Locações',
        descricao: 'estrutura completa',
        valor: 18500,
      },
      {
        categoria: 'Segurança',
        pessoa: 'Segurança Alfa',
        descricao: 'segurança, brigada e ambulância',
        valor: 7800,
      },
      { categoria: 'Equipe', pessoa: 'Equipe de Bar', descricao: 'equipe completa', valor: 6200 },
      { categoria: 'Bebida', pessoa: 'Bar do Léo', descricao: 'carga dobrada', valor: 13400 },
      { categoria: 'Marketing', pessoa: 'Juca Prado', descricao: 'campanha de aniversário', valor: 8600 },
      { categoria: 'Conteúdo', pessoa: 'Lia Torres', descricao: 'making of e aftermovie', valor: 3200 },
      { categoria: 'Locação', pessoa: null, descricao: 'locação estendida', valor: 14000 },
      { categoria: 'Taxas', pessoa: null, descricao: 'ECAD, alvarás e seguro', valor: 5400 },
    ],
    receitas: [
      { categoria: 'Bilheteria', descricao: 'ingressos', bilheteria: true, valor: 108000 },
      { categoria: 'Bar', descricao: 'consumo de bar', bilheteria: false, valor: 52000 },
      { categoria: 'Camarote', descricao: 'camarotes e open bar', bilheteria: false, valor: 38000 },
      {
        categoria: 'Patrocínio',
        descricao: 'patrocínio master de bebida',
        bilheteria: false,
        valor: 30000,
      },
      { categoria: 'Aniversário', descricao: 'pacotes de mesa', bilheteria: false, valor: 9000 },
    ],
    vendas: [
      {
        categoria: 'Camarote',
        descricao: 'Camarote VIP 10 pessoas',
        comprador: 'Grupo Vinhedo',
        observacoes:
          'Lista fechada: 10 nomes enviados no WhatsApp. Open bar incluso. Pagaram 50% adiantado, resto na porta.',
        valor: 6800,
      },
      {
        categoria: 'Camarote',
        descricao: 'Camarote 6 pessoas',
        comprador: 'Duda Ferraz',
        observacoes: 'Cliente antiga. Pediu mesa perto do palco. Pix integral.',
        valor: 3600,
      },
      {
        categoria: 'Aniversário',
        descricao: 'Pacote aniversário 20 pessoas',
        comprador: 'Tiago Brum',
        observacoes: 'Bolo entra 1h. Lista de 20 nomes no direct. Cortesia para o aniversariante.',
        valor: 2400,
      },
    ],
  },
]

/**
 * Variação determinística de ±12% a partir de duas chaves inteiras.
 *
 * Substitui `Math.random()` porque seed precisa ser reproduzível: com aleatório,
 * o dashboard muda a cada `db:seed`, nenhuma captura serve de referência e um
 * erro de cálculo não se reproduz duas vezes. Mesmo motivo pelo qual a cor de
 * identidade usa hash e não sorteio (lib/cores.ts).
 */
function jitter(a: number, b: number): number {
  const passo = ((a * 7 + b * 13) % 25) - 12
  return 1 + passo / 100
}

/**
 * O ticket médio que a festa planeja praticar.
 *
 * Sai da bilheteria prevista dividida por 75% da capacidade — a lotação que se
 * planeja, não a lotação máxima. É usado para derivar a bilheteria REALIZADA a
 * partir do público pagante, e isso importa: se bilheteria, pagantes e ticket
 * fossem três números soltos, o ticket médio que a tela calcula não fecharia
 * com a bilheteria da mesma linha e o seed se contradiria.
 */
function ticketDaFesta(festa: Festa): number {
  const bilheteria = festa.receitas.find((receita) => receita.bilheteria)
  if (!bilheteria) return 0
  return Math.round(bilheteria.valor / (festa.capacidade * 0.75))
}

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
          uso: USADAS_NO_FIXO.has(nome) ? 'ambos' : 'evento',
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.categoria.id })
      if (linha) categorias.set(`custo:${nome}`, linha.id)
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

    const canaisDeVenda = new Map<string, string>()
    for (const [indice, dados] of CANAIS_DE_VENDA.entries()) {
      const [linha] = await tx
        .insert(esquema.canalPost)
        .values({
          organizacaoId,
          nome: dados.nome,
          tipo: 'venda',
          percentualTaxa: dados.taxa,
          ordem: indice,
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.canalPost.id })
      if (linha) canaisDeVenda.set(dados.nome, linha.id)
    }
    for (const [indice, nome] of CANAIS.entries()) {
      await tx.insert(esquema.canalPost).values({
        organizacaoId,
        nome,
        tipo: 'divulgacao',
        ordem: CANAIS_DE_VENDA.length + indice,
        criadoPor: usuarioId,
        atualizadoPor: usuarioId,
      })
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
          valorPadraoCentavos: pessoa.valor,
          telefone: '11999990000',
          criadoPor: usuarioId,
          atualizadoPor: usuarioId,
        })
        .returning({ id: esquema.pessoa.id })
      if (linha) pessoas.set(pessoa.nome, linha.id)
    }

    console.log(
      `→ ${categorias.size} categorias, ${CANAIS.length + CANAIS_DE_VENDA.length} canais, ${locais.size} locais e ${pessoas.size} pessoas`,
    )

    // ---- eventos -----------------------------------------------------------
    const categoriaId = (chave: string): string => {
      const id = categorias.get(chave)
      if (!id) throw new Error(`categoria ${chave} não encontrada`)
      return id
    }


    const hoje = hojeISO(TIMEZONE)
    let eventosCriados = 0
    let custosCriados = 0
    let receitasCriadas = 0

    for (const [indiceFesta, festa] of FESTAS.entries()) {
      for (const [indiceOcorrencia, ocorrencia] of festa.ocorrencias.entries()) {
        const dia = somarDias(hoje, ocorrencia.dias)
        const diaDoFim = festa.horario.viraODia ? somarDias(dia, 1) : dia
        const passado = ocorrencia.pagantes !== null && !ocorrencia.cancelado

        const status = ocorrencia.cancelado
          ? 'cancelado'
          : passado
            ? 'realizado'
            : // A ocorrência mais distante fica em "planejado": a lista de
              // eventos tem três estados e o seed precisa mostrar os três.
              ocorrencia.dias > 20
              ? 'planejado'
              : 'confirmado'

        const [criado] = await tx
          .insert(esquema.evento)
          .values({
            organizacaoId,
            nome: `${festa.nome}${ocorrencia.sufixo}`,
            cor: festa.cor,
            localId: locais.get(festa.local) ?? null,
            dataInicio: localParaUtc(`${dia}T${festa.horario.inicio}`, TIMEZONE),
            dataFim: localParaUtc(`${diaDoFim}T${festa.horario.fim}`, TIMEZONE),
            capacidade: festa.capacidade,
            status,
            percentualImposto: festa.imposto,
            publicoPagante: ocorrencia.pagantes,
            publicoCortesia: ocorrencia.cortesias,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
          .returning({ id: esquema.evento.id })
        if (!criado) throw new Error(`não consegui criar "${festa.nome}"`)
        eventosCriados += 1

        // ---- custos da ocorrência ----
        for (const [indice, modelo] of festa.custos.entries()) {
          const ehPercentual = modelo.percentual !== undefined
          const orcado = reais(modelo.valor)
          /*
           * O realizado difere do previsto de propósito, e não por pouco.
           *
           * Um seed em que realizado == previsto faz a tela parecer certa e
           * esconde justamente o que o produto mede: a distância entre os dois.
           * O jitter é determinístico (ver o comentário dele) para a captura de
           * tela de ontem continuar valendo hoje.
           */
          const realizado = passado
            ? Math.round(orcado * jitter(indiceFesta + indice, indiceOcorrencia))
            : null

          /*
           * Contas em aberto nas DUAS ocorrências mais recentes de cada série.
           *
           * A tela de contas a pagar e a fila de atenção do Início só têm o que
           * mostrar se existir pendência com vencimento no passado e no futuro.
           * Pagar tudo do passado deixaria as duas telas vazias.
           */
          const emAberto = indice % 3 === 0 && ocorrencia.dias > -20
          const pago = passado && !emAberto

          await tx.insert(esquema.custoEvento).values({
            organizacaoId,
            eventoId: criado.id,
            categoriaId: categoriaId(`custo:${modelo.categoria}`),
            pessoaId: modelo.pessoa ? (pessoas.get(modelo.pessoa) ?? null) : null,
            descricao: modelo.descricao,
            tipoValor: ehPercentual ? 'percentual' : 'fixo',
            valorOrcadoCentavos: ehPercentual ? 0 : orcado,
            valorRealizadoCentavos: ehPercentual ? null : realizado,
            // O schema aceita string ou ausência, nunca null: em custo fixo o
            // campo não existe, e escrever null seria dizer "percentual zero".
            ...(modelo.percentual !== undefined && { percentual: modelo.percentual }),
            statusPagamento: pago ? 'pago' : 'pendente',
            dataVencimento: somarDias(dia, 3),
            dataPagamento: pago ? somarDias(dia, 2) : null,
            // Conta paga guarda o que saiu do caixa e como. Percentual fica sem
            // valor pago: o devido dele sai da receita, calculada na tela.
            valorPagoCentavos: pago && !ehPercentual ? (realizado ?? orcado) : null,
            formaPagamento: pago ? (indice % 2 === 0 ? 'pix' : 'transferencia') : null,
            ordem: indice,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
          custosCriados += 1
        }

        /*
         * As vendas externas entram SÓ na ocorrência realizada mais recente de
         * cada série.
         *
         * Repetir a mesma venda em quatro edições diria que a Ana Prado comprou
         * o mesmo camarote quatro vezes, e a aba passaria a ilustrar um erro de
         * dado em vez do recurso. A mais recente é a que o usuário abre primeiro.
         */
        const ehVitrineDeVendas =
          passado && ocorrencia.dias === Math.max(...festa.ocorrencias.filter((o) => o.pagantes !== null && !o.cancelado).map((o) => o.dias))

        if (ehVitrineDeVendas) {
          for (const [indice, venda] of (festa.vendas ?? []).entries()) {
            const valor = reais(venda.valor)
            await tx.insert(esquema.receitaEvento).values({
              organizacaoId,
              eventoId: criado.id,
              categoriaId: categoriaId(`receita:${venda.categoria}`),
              descricao: venda.descricao,
              comprador: venda.comprador,
              observacoes: venda.observacoes,
              canalId: canaisDeVenda.get('Lista de promoter') ?? null,
              // Venda externa já entrou: previsto e recebido são o mesmo número.
              valorPrevistoCentavos: valor,
              valorRealizadoCentavos: valor,
              ordem: festa.receitas.length + indice,
              criadoPor: usuarioId,
              atualizadoPor: usuarioId,
            })
            receitasCriadas += 1
          }
        }

        // ---- receitas da ocorrência ----
        for (const [indice, modelo] of festa.receitas.entries()) {
          const previsto = reais(modelo.valor)
          /*
           * Bilheteria realizada sai de pagantes × ticket, não de um número
           * solto: é o único jeito de o ticket médio da tela fechar com a
           * bilheteria e o público da mesma linha. Inventar os três em separado
           * produz um seed que se contradiz.
           */
          const realizado = passado
            ? modelo.bilheteria
              ? reais(Math.round((ocorrencia.pagantes ?? 0) * ticketDaFesta(festa)))
              : Math.round(previsto * jitter(indice, indiceFesta + indiceOcorrencia))
            : null

          await tx.insert(esquema.receitaEvento).values({
            organizacaoId,
            eventoId: criado.id,
            categoriaId: categoriaId(`receita:${modelo.categoria}`),
            descricao: modelo.descricao,
            // Bilheteria entra pelo ingresso online; o resto não tem canal.
            canalId: modelo.bilheteria ? (canaisDeVenda.get('Ingresso online') ?? null) : null,
            valorPrevistoCentavos: previsto,
            valorRealizadoCentavos: realizado,
            ordem: indice,
            criadoPor: usuarioId,
            atualizadoPor: usuarioId,
          })
          receitasCriadas += 1
        }
      }

      console.log(
        `→ "${festa.nome}": ${festa.ocorrencias.length} ocorrências, ` +
          `${festa.custos.length} custos e ${festa.receitas.length} receitas cada`,
      )
    }

    console.log(
      `→ ${eventosCriados} eventos, ${custosCriados} custos e ${receitasCriadas} receitas`,
    )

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
