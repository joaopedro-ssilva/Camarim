/**
 * Cores de identidade — evento e categoria.
 *
 * ## Por que uma paleta FECHADA, e não um seletor de cor livre
 *
 * Cor livre quebra o sistema de três formas, todas já vistas em produto real:
 * o usuário escolhe algo sem contraste no fundo quase-preto; escolhe algo que
 * some no tema claro; ou escolhe um tom que briga com os sinais (âmbar, rosa) e
 * confunde classificação com estado. Seis cores curadas resolvem
 * as três de uma vez e ainda mantêm a tela parecendo um sistema, não um mural.
 *
 * ## Por que guardamos o SLUG, e não o hex
 *
 * O banco guarda `'violeta'`, não `'#a98bff'`. Assim a paleta pode ser reafinada
 * num arquivo só, e cada slug resolve para uma variável CSS que já tem versão
 * clara e escura — cor gravada como hex no banco só tem uma versão, e uma das
 * duas sempre fica ruim.
 *
 * ## Por que a cor é DERIVADA quando ninguém escolheu
 *
 * O pedido original era "não parecer só várias linhas com nomes diferentes". Se
 * a cor fosse opcional e começasse vazia, a lista continuaria cinza até alguém
 * editar evento por evento — ou seja, nunca. Derivando do nome, todo evento
 * nasce com identidade, e quem quiser troca. Derivação é estável: o mesmo nome
 * dá sempre a mesma cor, então a memória visual do usuário funciona.
 *
 * ## O limite deliberado
 *
 * Estas cores aparecem SÓ em lugares pequenos: o emblema com as iniciais, um
 * ponto antes do nome, uma régua fina. Nunca como fundo largo, nunca em botão.
 * O botão lima continua sendo o único lugar onde a cor significa "ação", e as de
 * sinal (âmbar pendente, vermelho vencido) continuam sendo as únicas que
 * significam estado. Identidade informa QUEM é; não informa o que fazer nem
 * como está.
 */

/*
 * As seis cores do seletor "Cor da série" do design system. A paleta anterior
 * tinha oito (ardósia, azul, índigo, violeta, rosa, coral, âmbar, turquesa) e
 * proibia o verde-amarelado por colidir com o acento; o design trouxe o lima
 * para a identidade — a série "Quarta Universitária" é lima — e ele vale.
 *
 * Os slugs antigos continuam aceitos na LEITURA (ver LEGADO abaixo), e a
 * migration 0008 reescreve os que estavam no banco.
 */
export const CORES_DE_IDENTIDADE = ['neutra', 'violeta', 'lima', 'rosa', 'ambar', 'lilas'] as const

export type CorDeIdentidade = (typeof CORES_DE_IDENTIDADE)[number]

export const ROTULO_DA_COR: Record<CorDeIdentidade, string> = {
  neutra: 'Neutra',
  violeta: 'Violeta',
  lima: 'Lima',
  rosa: 'Rosa',
  ambar: 'Âmbar',
  lilas: 'Lilás',
}

/** Slug antigo → slug novo. Mesma tabela da migration 0008. */
const LEGADO: Record<string, CorDeIdentidade> = {
  ardosia: 'neutra',
  azul: 'lilas',
  indigo: 'violeta',
  coral: 'rosa',
  turquesa: 'lima',
}

export function ehCorDeIdentidade(valor: unknown): valor is CorDeIdentidade {
  return typeof valor === 'string' && (CORES_DE_IDENTIDADE as readonly string[]).includes(valor)
}

/**
 * Hash estável de um texto para um índice da paleta.
 *
 * FNV-1a de 32 bits: rápido, sem dependência, e — o que importa aqui — o mesmo
 * nome produz sempre a mesma cor, em qualquer máquina e em qualquer sessão. Um
 * `Math.random` daria uma cor nova a cada render e a identidade não existiria.
 */
function indiceDoNome(texto: string): number {
  let hash = 0x811c9dc5
  /*
   * Os dígitos saem antes do hash, e isso é o ponto todo da derivação.
   *
   * "Sexta Baile · edição 14" e "· edição 15" são a MESMA festa em semanas
   * diferentes. Com os números dentro do hash, cada edição ganharia uma cor
   * distinta e a lista viraria um arco-íris onde nada identifica nada. Sem eles,
   * a série inteira compartilha uma cor — que é exatamente o que faz o olho
   * reconhecer "isto é o Sexta Baile" numa lista com várias festas diferentes.
   *
   * Qual edição é, a coluna de data já responde.
   */
  const limpo = texto.trim().toLowerCase().replace(/\d+/g, '')
  for (let i = 0; i < limpo.length; i += 1) {
    hash ^= limpo.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash % CORES_DE_IDENTIDADE.length
}

/**
 * A cor que vale: a escolhida, ou a derivada do nome.
 *
 * `neutra` é o tom sem matiz da paleta e continua disponível para escolha
 * explícita — quem quiser um evento sem cor forte escolhe neutra de propósito.
 */
export function corDeIdentidade(
  corEscolhida: string | null | undefined,
  nome: string,
): CorDeIdentidade {
  if (ehCorDeIdentidade(corEscolhida)) return corEscolhida
  const legado = corEscolhida ? LEGADO[corEscolhida] : undefined
  if (legado) return legado
  return CORES_DE_IDENTIDADE[indiceDoNome(nome)] ?? 'neutra'
}

/**
 * As classes utilitárias de cada cor.
 *
 * São escritas por extenso, e não montadas com template string, porque o
 * Tailwind varre o código como TEXTO: `bg-id-${cor}` nunca chegaria ao CSS
 * final. Verboso de propósito — a alternativa é uma classe que some no build.
 */
interface ClassesDeCor {
  /** Emblema: fundo tênue + texto na cor + anel. */
  emblema: string
  /** Ponto sólido, para lista densa. */
  ponto: string
  /** Régua vertical fina, para a borda esquerda de uma linha ou cartão. */
  regua: string
  /**
   * Faixa: a linha INTEIRA tingida, para cabeçalho de grupo numa grade.
   *
   * É a exceção consciente ao "só em lugar pequeno" do cabeçalho deste arquivo,
   * e existe por um problema real que o dono do produto apontou: dentro de uma
   * pasta de categoria, o cabeçalho do grupo tinha a mesma silhueta de uma linha
   * de custo — então "Atração" parecia um gasto chamado Atração. Ponto colorido
   * e negrito não resolviam, porque o contorno continuava igual.
   *
   * Tingir a linha toda resolve porque muda a SILHUETA, e não o detalhe: o olho
   * separa banda de linha antes de ler qualquer palavra.
   *
   * O limite que importa continua: a faixa usa o tom suave (14% de alfa), nunca
   * a cor sólida, e o texto em cima fica em tinta neutra. Cor sólida atrás de
   * texto exigiria calcular contraste de seis cores em dois temas, e o acento
   * verde continua sendo a única cor que significa AÇÃO.
   */
  faixa: string
  /**
   * Só a cor do texto. Para etiqueta e chip, sempre junto de `faixa`.
   *
   * O par `faixa` + `texto` é a etiqueta de classificação do sistema: fundo a
   * 14% de alfa com a mesma cor cheia na letra. Não use `texto` sozinho sobre o
   * fundo da aplicação — algumas das seis cores não têm contraste suficiente
   * contra o quase-preto quando aplicadas em texto pequeno.
   */
  texto: string
}

export const CLASSES_DA_COR: Record<CorDeIdentidade, ClassesDeCor> = {
  neutra: {
    emblema: 'bg-[var(--id-neutra-suave)] text-[var(--id-neutra)] ring-[var(--id-neutra-borda)]',
    ponto: 'bg-[var(--id-neutra)]',
    regua: 'bg-[var(--id-neutra)]',
    faixa: 'bg-[var(--id-neutra-suave)]',
    texto: 'text-[var(--id-neutra)]',
  },
  violeta: {
    emblema: 'bg-[var(--id-violeta-suave)] text-[var(--id-violeta)] ring-[var(--id-violeta-borda)]',
    ponto: 'bg-[var(--id-violeta)]',
    regua: 'bg-[var(--id-violeta)]',
    faixa: 'bg-[var(--id-violeta-suave)]',
    texto: 'text-[var(--id-violeta)]',
  },
  lima: {
    emblema: 'bg-[var(--id-lima-suave)] text-[var(--id-lima)] ring-[var(--id-lima-borda)]',
    ponto: 'bg-[var(--id-lima)]',
    regua: 'bg-[var(--id-lima)]',
    faixa: 'bg-[var(--id-lima-suave)]',
    texto: 'text-[var(--id-lima)]',
  },
  rosa: {
    emblema: 'bg-[var(--id-rosa-suave)] text-[var(--id-rosa)] ring-[var(--id-rosa-borda)]',
    ponto: 'bg-[var(--id-rosa)]',
    regua: 'bg-[var(--id-rosa)]',
    faixa: 'bg-[var(--id-rosa-suave)]',
    texto: 'text-[var(--id-rosa)]',
  },
  ambar: {
    emblema: 'bg-[var(--id-ambar-suave)] text-[var(--id-ambar)] ring-[var(--id-ambar-borda)]',
    ponto: 'bg-[var(--id-ambar)]',
    regua: 'bg-[var(--id-ambar)]',
    faixa: 'bg-[var(--id-ambar-suave)]',
    texto: 'text-[var(--id-ambar)]',
  },
  lilas: {
    emblema: 'bg-[var(--id-lilas-suave)] text-[var(--id-lilas)] ring-[var(--id-lilas-borda)]',
    ponto: 'bg-[var(--id-lilas)]',
    regua: 'bg-[var(--id-lilas)]',
    faixa: 'bg-[var(--id-lilas-suave)]',
    texto: 'text-[var(--id-lilas)]',
  },
}
