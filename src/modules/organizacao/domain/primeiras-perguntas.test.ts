import { describe, expect, it } from 'vitest'
import { AJUSTES_PADRAO, NOMES_DE_AJUSTE } from '@/lib/ajustes'
import { ajustesDasRespostas, NOMES_DE_PERGUNTA, PERGUNTAS, type Respostas } from './primeiras-perguntas'

/**
 * O mapa de respostas para ajustes é a parte do onboarding que pode errar em
 * silêncio: uma resposta ligada ao ajuste errado esconde uma tela que a pessoa
 * precisava, e ela não tem como saber que a tela existia. Por isso cada
 * desligamento tem um teste nominal.
 */
describe('ajustesDasRespostas', () => {
  it('sem resposta nenhuma, entrega o padrão: todas as telas, um valor por custo', () => {
    expect(ajustesDasRespostas({})).toEqual(AJUSTES_PADRAO)
    expect(AJUSTES_PADRAO.usarOrcamento).toBe(false)
  })

  it('só liga o que nasce desligado quando a resposta pede, e só o orçamento', () => {
    // Varre todas as combinações de opção das seis perguntas. Um ajuste que
    // nasce `false` só pode virar `true` se for o orçamento E a pessoa tiver
    // respondido "Planejo antes". Se outro ajuste nascer `false` um dia, este
    // teste pega a resposta que tentar ligá-lo por conta própria.
    for (const combinacao of todasAsCombinacoes()) {
      const ajustes = ajustesDasRespostas(combinacao)
      for (const nome of NOMES_DE_AJUSTE) {
        if (AJUSTES_PADRAO[nome] || !ajustes[nome]) continue
        expect(nome).toBe('usarOrcamento')
        expect(combinacao.planejamento).toBe('planejo')
      }
    }
  })

  it('uma ou duas festas por ano desliga o comparativo', () => {
    expect(ajustesDasRespostas({ frequencia: 'ano' }).mostrarComparativo).toBe(false)
    expect(ajustesDasRespostas({ frequencia: 'uma' }).mostrarComparativo).toBe(true)
  })

  it('só "planejo antes" liga o modo orçamento', () => {
    expect(ajustesDasRespostas({ planejamento: 'anoto' }).usarOrcamento).toBe(false)
    expect(ajustesDasRespostas({}).usarOrcamento).toBe(false)
    expect(ajustesDasRespostas({ planejamento: 'planejo' }).usarOrcamento).toBe(true)
  })

  it('entrada livre desliga ponto de equilíbrio E vendas externas', () => {
    const ajustes = ajustesDasRespostas({ ingresso: 'nao' })
    expect(ajustes.mostrarPontoDeEquilibrio).toBe(false)
    expect(ajustes.mostrarVendasExternas).toBe(false)
  })

  it('ninguém divulga desliga a aba Divulgação; agência mantém', () => {
    expect(ajustesDasRespostas({ divulgacao: 'ninguem' }).mostrarDivulgacao).toBe(false)
    expect(ajustesDasRespostas({ divulgacao: 'agencia' }).mostrarDivulgacao).toBe(true)
  })

  /**
   * O caso que justifica as duas perguntas conversarem: quem tem a casa própria
   * TEM custo fixo (aluguel, salário, contador), mesmo que responda "não tenho"
   * por não pensar no aluguel como custo fixo. Desligar Mensal nesse caso
   * esconderia justamente a tela principal daquele perfil.
   */
  it('local próprio mantém Mensal mesmo quem diz não ter custo fixo', () => {
    expect(ajustesDasRespostas({ custoFixo: 'nao', local: 'proprio' }).mostrarMensal).toBe(true)
    expect(ajustesDasRespostas({ custoFixo: 'nao', local: 'alugo' }).mostrarMensal).toBe(false)
    expect(ajustesDasRespostas({ custoFixo: 'nao', local: 'varia' }).mostrarMensal).toBe(false)
    expect(ajustesDasRespostas({ custoFixo: 'nao' }).mostrarMensal).toBe(false)
    expect(ajustesDasRespostas({ custoFixo: 'sim', local: 'alugo' }).mostrarMensal).toBe(true)
  })

  it('o produtor de uma festa por mês que anota o gasto perde quatro telas', () => {
    const ajustes = ajustesDasRespostas({
      frequencia: 'uma',
      local: 'alugo',
      planejamento: 'anoto',
      ingresso: 'sim',
      custoFixo: 'nao',
      divulgacao: 'ninguem',
    })
    expect(ajustes.usarOrcamento).toBe(false)
    expect(ajustes.mostrarMensal).toBe(false)
    expect(ajustes.mostrarDivulgacao).toBe(false)
    // O que ele usa continua de pé: custos, receitas e a fila de pagamento.
    expect(ajustes.mostrarContasAPagar).toBe(true)
    expect(ajustes.mostrarPontoDeEquilibrio).toBe(true)
  })

  it('o produtor de festival mantém o orçamento, que é o que ele mais usa', () => {
    const ajustes = ajustesDasRespostas({
      frequencia: 'ano',
      local: 'alugo',
      planejamento: 'planejo',
      ingresso: 'sim',
      custoFixo: 'nao',
      divulgacao: 'eu',
    })
    expect(ajustes.usarOrcamento).toBe(true)
    expect(ajustes.mostrarContasAPagar).toBe(true)
    expect(ajustes.mostrarComparativo).toBe(false)
  })
})

describe('PERGUNTAS', () => {
  it('cobre as seis perguntas, na ordem da lista canônica', () => {
    expect(PERGUNTAS.map((pergunta) => pergunta.nome)).toEqual([...NOMES_DE_PERGUNTA])
  })

  it('toda pergunta tem ao menos uma opção com consequência visível', () => {
    // O critério para uma pergunta merecer existir: ela muda algo que se vê.
    // Pergunta sem nenhuma opção com `efeito` é pergunta que só gasta o tempo
    // de quem está chegando.
    for (const pergunta of PERGUNTAS) {
      expect(pergunta.opcoes.some((opcao) => opcao.efeito)).toBe(true)
    }
  })

  /**
   * Opção que escreve um efeito tem de MUDAR algo — mas não necessariamente
   * desligando por conta própria. "O local é meu" nao desliga nada sozinha: ela
   * MANTÉM a tela Mensal que a pergunta sobre custo fixo desligaria. O
   * invariante certo é este: existe alguma combinação das outras respostas em
   * que trocar só esta opção muda o resultado.
   *
   * É o teste que pega texto de efeito que envelheceu: se alguem simplificar o
   * mapa e deixar a frase na tela, isto falha.
   */
  it('toda opção com efeito escrito muda o resultado em alguma combinação', () => {
    const combinacoes = todasAsCombinacoes()
    for (const pergunta of PERGUNTAS) {
      for (const opcao of pergunta.opcoes) {
        if (!opcao.efeito) continue
        const mudaAlgo = combinacoes.some((base) =>
          pergunta.opcoes.some((outra) => {
            if (outra.valor === opcao.valor) return false
            const comEsta = ajustesDasRespostas({ ...base, [pergunta.nome]: opcao.valor })
            const comOutra = ajustesDasRespostas({ ...base, [pergunta.nome]: outra.valor })
            return NOMES_DE_AJUSTE.some((nome) => comEsta[nome] !== comOutra[nome])
          }),
        )
        expect(mudaAlgo, `${pergunta.nome} / ${opcao.valor}`).toBe(true)
      }
    }
  })
})

/** Produto cartesiano das opções das seis perguntas. */
function todasAsCombinacoes(): Respostas[] {
  let combinacoes: Respostas[] = [{}]
  for (const pergunta of PERGUNTAS) {
    const proximas: Respostas[] = []
    for (const parcial of combinacoes) {
      for (const opcao of pergunta.opcoes) {
        proximas.push({ ...parcial, [pergunta.nome]: opcao.valor })
      }
    }
    combinacoes = proximas
  }
  return combinacoes
}
