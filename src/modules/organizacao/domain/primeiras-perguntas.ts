/**
 * As seis perguntas do primeiro acesso, e o que cada resposta liga ou desliga.
 *
 * Função pura, com teste, e não um `if` dentro do formulário. O motivo é que
 * esta é a parte do onboarding que pode dar errado em silêncio: uma resposta
 * mapeada para o ajuste errado esconde uma tela que a pessoa precisava, e ela
 * não tem como saber que existia. O mapa está aqui para ser lido e conferido.
 *
 * **O critério para uma pergunta merecer existir é ter CONSEQUÊNCIA VISÍVEL.**
 * Nenhuma delas pergunta "você gosta de gráficos": cada uma liga ou desliga
 * algo que se vê na tela seguinte, e o formulário mostra o que vai acontecer
 * enquanto se responde.
 *
 * Duas regras que vêm da auditoria, seção 7, e que o resto do fluxo respeita:
 *
 *  1. **Pular tem de levar a um sistema funcionando.** Toda tela nasce à vista
 *     (`AJUSTES_PADRAO`), então pular entrega todas as telas. A única coisa
 *     que nasce desligada é o modo orçamento, que não esconde tela: deixa a
 *     linha de custo com um valor só.
 *  2. **Toda resposta é mudável depois**, em Configurações. O questionário
 *     escolhe valores iniciais; ele não decide nada para sempre.
 *
 * O que estas perguntas NÃO decidem: `mostrarContasAPagar` e
 * `mostrarPessoaNoCusto`. Controlar vencimento é a tela de maior valor do
 * sistema e ninguém chega querendo desligá-la; a coluna Pessoa é detalhe de
 * densidade, não de modelo de negócio. As duas ficam no padrão e esperam em
 * Configurações, que é onde se mexe no que se descobriu depois de usar.
 */
import { AJUSTES_PADRAO, type AjustesDeTela } from '@/lib/ajustes'

export const NOMES_DE_PERGUNTA = [
  'frequencia',
  'local',
  'planejamento',
  'ingresso',
  'custoFixo',
  'divulgacao',
] as const

export type NomeDePergunta = (typeof NOMES_DE_PERGUNTA)[number]

export interface OpcaoDePergunta {
  valor: string
  rotulo: string
  /** O que esta resposta muda na tela. Aparece sob a opção escolhida. */
  efeito?: string
}

export interface Pergunta {
  nome: NomeDePergunta
  enunciado: string
  /** Por que o sistema está perguntando. Uma linha, sob o enunciado. */
  porque: string
  opcoes: readonly OpcaoDePergunta[]
}

export const PERGUNTAS: readonly Pergunta[] = [
  {
    nome: 'frequencia',
    enunciado: 'Quantas festas você faz por mês?',
    porque: 'Decide se vale comparar edições entre si.',
    opcoes: [
      { valor: 'uma', rotulo: 'Uma' },
      { valor: 'duas-a-quatro', rotulo: 'De duas a quatro' },
      { valor: 'cinco-ou-mais', rotulo: 'Cinco ou mais' },
      {
        valor: 'ano',
        rotulo: 'Uma ou duas por ano',
        efeito: 'Sem o comparativo entre festas — com duas por ano não há o que comparar.',
      },
    ],
  },
  {
    nome: 'local',
    enunciado: 'O local é seu ou você aluga?',
    porque: 'Local próprio tem aluguel, salário e contador correndo todo mês, fora das festas.',
    opcoes: [
      {
        valor: 'proprio',
        rotulo: 'É meu',
        efeito: 'Com a tela Mensal, para o custo que corre fora das festas.',
      },
      { valor: 'alugo', rotulo: 'Alugo a cada festa' },
      { valor: 'varia', rotulo: 'Varia' },
    ],
  },
  {
    nome: 'planejamento',
    enunciado: 'Você planeja um orçamento antes, ou anota o que gastou?',
    porque: 'É a pergunta que decide se cada custo tem um valor ou dois.',
    opcoes: [
      {
        valor: 'planejo',
        rotulo: 'Planejo antes',
        efeito: 'Cada custo tem previsto e valor final, e o sistema compara os dois.',
      },
      {
        valor: 'anoto',
        rotulo: 'Anoto o que gastei',
        efeito: 'Um valor por custo. Menos uma coluna em toda linha da grade.',
      },
    ],
  },
  {
    nome: 'ingresso',
    enunciado: 'Você vende ingresso?',
    porque: 'Ponto de equilíbrio e ticket médio só existem para quem vende.',
    opcoes: [
      { valor: 'sim', rotulo: 'Sim' },
      {
        valor: 'nao',
        rotulo: 'Não, a entrada é livre',
        efeito: 'Sem ponto de equilíbrio e sem a aba de camarote e pacote.',
      },
    ],
  },
  {
    nome: 'custoFixo',
    enunciado: 'Você tem custo fixo mensal?',
    porque: 'Aluguel, salário, contador, software — o que corre mesmo sem festa.',
    opcoes: [
      { valor: 'sim', rotulo: 'Tenho' },
      {
        valor: 'nao',
        rotulo: 'Não tenho',
        efeito: 'Sem a tela Mensal. Todo custo pertence a uma festa.',
      },
    ],
  },
  {
    nome: 'divulgacao',
    enunciado: 'Quem faz a divulgação?',
    porque: 'O cronograma de posts só serve a quem planeja a campanha.',
    opcoes: [
      { valor: 'eu', rotulo: 'Eu ou minha equipe' },
      { valor: 'agencia', rotulo: 'Uma agência' },
      {
        valor: 'ninguem',
        rotulo: 'Ninguém, o público já sabe',
        efeito: 'Sem a aba Divulgação.',
      },
    ],
  },
] as const

export type Respostas = Partial<Record<NomeDePergunta, string>>

/**
 * Os ajustes que estas respostas produzem.
 *
 * Parte de `AJUSTES_PADRAO` e, em TELA, só DESLIGA: resposta em branco deixa o
 * padrão, e o padrão é ver todas. Assim uma pergunta não respondida nunca
 * esconde nada — o erro possível aqui é mostrar demais, que o usuário percebe e
 * corrige, e não esconder, que ele não percebe.
 *
 * A única coisa que uma resposta LIGA é o modo orçamento, que nasce desligado
 * e não é tela: "Planejo antes" devolve à linha de custo a coluna do previsto.
 */
export function ajustesDasRespostas(respostas: Respostas): AjustesDeTela {
  const ajustes: AjustesDeTela = { ...AJUSTES_PADRAO }

  if (respostas.frequencia === 'ano') ajustes.mostrarComparativo = false
  if (respostas.planejamento === 'planejo') ajustes.usarOrcamento = true

  if (respostas.ingresso === 'nao') {
    ajustes.mostrarPontoDeEquilibrio = false
    // Camarote e pacote com nome do comprador sao venda de entrada por outro
    // canal: quem nao cobra entrada nao tem o que registrar ali.
    ajustes.mostrarVendasExternas = false
  }

  /*
   * Mensal depende de DUAS perguntas, e a ordem importa: local proprio implica
   * custo que corre todo mes (aluguel, salario), ainda que a pessoa responda
   * "nao tenho custo fixo" por nao ter pensado no aluguel como custo fixo.
   * Por isso o "nao" da pergunta 5 so desliga quando o local nao e proprio.
   */
  if (respostas.custoFixo === 'nao' && respostas.local !== 'proprio') {
    ajustes.mostrarMensal = false
  }

  if (respostas.divulgacao === 'ninguem') ajustes.mostrarDivulgacao = false

  return ajustes
}
