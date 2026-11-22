import { describe, expect, it } from 'vitest'
import { formatarBRL } from '@/lib/money'
import { agruparPorTransacao, descrever, formatarValor, nomeDoAutor } from './descrever'

const opcoes = { timezone: 'America/Sao_Paulo', nomes: { 'id-som': 'Som e luz' } }

describe('descrever', () => {
  it('alteração de custo: só o que mudou, com o vocabulário do sistema', () => {
    const descricao = descrever(
      {
        tabela: 'custo_evento',
        acao: 'alterou',
        rotulo: 'Cachê do DJ',
        antes: { valor_realizado_centavos: 200_000, status_pagamento: 'pendente' },
        depois: { valor_realizado_centavos: 240_000, status_pagamento: 'pago' },
      },
      opcoes,
    )
    expect(descricao.frase).toBe('alterou o custo')
    expect(descricao.alvo).toBe('Cachê do DJ')
    expect(descricao.mudancas).toEqual([
      { campo: 'Valor final', antes: formatarBRL(200_000), depois: formatarBRL(240_000) },
      { campo: 'Pagamento', antes: 'Em aberto', depois: 'Pago' },
    ])
  })

  it('a mesma coluna é "Recebido" numa receita', () => {
    const descricao = descrever(
      {
        tabela: 'receita_evento',
        acao: 'alterou',
        rotulo: 'Bilheteria',
        antes: { valor_realizado_centavos: null },
        depois: { valor_realizado_centavos: 100 },
      },
      opcoes,
    )
    expect(descricao.mudancas[0]).toEqual({ campo: 'Recebido', antes: '—', depois: formatarBRL(100) })
  })

  it('exclusão mostra quanto valia, e só o dinheiro', () => {
    const descricao = descrever(
      {
        tabela: 'custo_evento',
        acao: 'excluiu',
        rotulo: 'Segurança',
        antes: {
          descricao: 'Segurança',
          valor_orcado_centavos: 50_000,
          valor_realizado_centavos: null,
          observacoes: 'texto longo',
        },
        depois: null,
      },
      opcoes,
    )
    expect(descricao.frase).toBe('excluiu o custo')
    expect(descricao.mudancas).toEqual([{ campo: 'Previsto', antes: formatarBRL(50_000), depois: null }])
  })

  it('campo técnico não aparece', () => {
    const descricao = descrever(
      {
        tabela: 'custo_evento',
        acao: 'alterou',
        rotulo: 'x',
        antes: { comprovante_url: null, percentual_imposto: '0.00' },
        depois: { comprovante_url: 'a', percentual_imposto: '5.00' },
      },
      opcoes,
    )
    expect(descricao.mudancas).toEqual([])
  })

  it('ajuste de tela usa o título do ajuste e diz ligado ou desligado', () => {
    const descricao = descrever(
      {
        tabela: 'perfil_organizacao',
        acao: 'alterou',
        rotulo: null,
        antes: { mostrar_contas_a_pagar: true },
        depois: { mostrar_contas_a_pagar: false },
      },
      opcoes,
    )
    expect(descricao.frase).toBe('alterou os ajustes da organização')
    expect(descricao.mudancas).toEqual([
      { campo: 'Controlar vencimento', antes: 'Ligado', depois: 'Desligado' },
    ])
  })

  it('equipe: quem sai sozinho "saiu da equipe"; quem é removido tem o acesso tirado', () => {
    const saiu = descrever(
      { tabela: 'member', acao: 'excluiu', rotulo: 'Ana', antes: { role: 'admin', saiu: true }, depois: null },
      opcoes,
    )
    expect(saiu.frase).toBe('saiu da equipe')
    expect(saiu.alvo).toBeNull()

    const removida = descrever(
      { tabela: 'member', acao: 'excluiu', rotulo: 'Ana', antes: { role: 'admin' }, depois: null },
      opcoes,
    )
    expect(removida.frase).toBe('tirou o acesso de')
    expect(removida.alvo).toBe('Ana')
  })

  it('equipe: quem entra é quem age, e o papel sai em português', () => {
    const entrou = descrever(
      { tabela: 'member', acao: 'criou', rotulo: 'Ana', antes: null, depois: { role: 'admin' } },
      opcoes,
    )
    expect(entrou.frase).toBe('entrou na equipe')
    expect(entrou.alvo).toBeNull()
    expect(entrou.mudancas).toEqual([{ campo: 'Papel', antes: null, depois: 'Gestor' }])

    const papel = descrever(
      {
        tabela: 'member',
        acao: 'alterou',
        rotulo: 'Ana',
        antes: { role: 'member' },
        depois: { role: 'admin' },
      },
      opcoes,
    )
    expect(papel.frase).toBe('mudou o papel de')
    expect(papel.alvo).toBe('Ana')

    const convite = descrever(
      { tabela: 'invitation', acao: 'excluiu', rotulo: 'b@x.com', antes: { role: 'member' }, depois: null },
      opcoes,
    )
    expect(convite.frase).toBe('cancelou o convite de')
  })
})

describe('descrever o acesso por evento', () => {
  it('a pessoa é o alvo e o papel sai em português', () => {
    const liberou = descrever(
      { tabela: 'acesso_a_evento', acao: 'criou', rotulo: 'Ana', antes: null, depois: { papel: 'editor', usuario_id: 'x' } },
      opcoes,
    )
    expect(liberou.frase).toBe('liberou o evento para')
    expect(liberou.alvo).toBe('Ana')
    expect(liberou.mudancas).toEqual([{ campo: 'Acesso', antes: null, depois: 'Editor' }])

    const trocou = descrever(
      { tabela: 'acesso_a_evento', acao: 'alterou', rotulo: 'Ana', antes: { papel: 'editor' }, depois: { papel: 'leitor' } },
      opcoes,
    )
    expect(trocou.frase).toBe('mudou o acesso ao evento de')
    expect(trocou.mudancas).toEqual([{ campo: 'Acesso', antes: 'Editor', depois: 'Visualizador' }])

    const restringiu = descrever(
      { tabela: 'membro_restrito', acao: 'criou', rotulo: 'Ana', antes: null, depois: { usuario_id: 'x' } },
      opcoes,
    )
    expect(restringiu.frase).toBe('limitou a eventos escolhidos o acesso de')
    expect(restringiu.mudancas).toEqual([])
  })
})

describe('formatarValor', () => {
  it('cadastro por id vira o nome atual, ou "item excluído"', () => {
    expect(formatarValor('custo_evento', 'categoria_id', 'id-som', opcoes)).toBe('Som e luz')
    expect(formatarValor('custo_evento', 'categoria_id', 'sumiu', opcoes)).toBe('item excluído')
  })

  it('dia civil e instante', () => {
    expect(formatarValor('custo_evento', 'data_vencimento', '2026-11-20', opcoes)).toBe('20/11/2026')
    // 01h00 UTC é 22h00 do dia anterior em São Paulo.
    expect(
      formatarValor('evento', 'data_inicio', '2026-11-21T01:00:00+00:00', opcoes),
    ).toBe('20/11/2026 22h00')
  })

  it('percentual chega como texto do numeric', () => {
    expect(formatarValor('canal_post', 'percentual_taxa', '10.00', opcoes)).toBe('10,00%')
  })

  it('estoque fala a língua do estoque', () => {
    expect(formatarValor('movimento_estoque', 'tipo', 'sobra', opcoes)).toBe('Sobra de festa')
    expect(formatarValor('canal_post', 'tipo', 'venda', opcoes)).not.toBe('venda')
    expect(formatarValor('item_estoque', 'grupo', 'descartavel', opcoes)).toBe('Descartável')
    expect(formatarValor('item_estoque', 'unidade', 'garrafa', opcoes)).toBe('garrafa')
  })

  it('coluna em pontos-base (desde a migration 0016): 1000 é 10%', () => {
    expect(formatarValor('canal_post', 'taxa_bps', 1000, opcoes)).toBe('10,00%')
    expect(formatarValor('custo_evento', 'percentual_bps', 750, opcoes)).toBe('7,50%')
  })

  it('situação do evento e do post usam rótulos diferentes', () => {
    expect(formatarValor('evento', 'status', 'confirmado', opcoes)).toBe('Confirmado')
    expect(formatarValor('post_planejado', 'status', 'publicado', opcoes)).toBe('Publicado')
  })
})

describe('nomeDoAutor', () => {
  it('distingue o script da pessoa que saiu', () => {
    expect(nomeDoAutor(null, null)).toBe('Sistema')
    expect(nomeDoAutor('id', null)).toBe('Pessoa removida')
    expect(nomeDoAutor('id', 'Ana')).toBe('Ana')
  })
})

describe('agruparPorTransacao', () => {
  it('junta a mesma transação e põe a criação do evento na frente', () => {
    const grupos = agruparPorTransacao([
      { id: '1', transacao: 9, tabela: 'custo_evento', acao: 'criou' },
      { id: '2', transacao: 9, tabela: 'evento', acao: 'criou' },
      { id: '3', transacao: 9, tabela: 'receita_evento', acao: 'criou' },
      { id: '4', transacao: 7, tabela: 'custo_evento', acao: 'alterou' },
    ])
    expect(grupos).toHaveLength(2)
    expect(grupos[0]?.principal.id).toBe('2')
    expect(grupos[0]?.junto.map((item) => item.id)).toEqual(['1', '3'])
    expect(grupos[1]?.principal.id).toBe('4')
    expect(grupos[1]?.junto).toEqual([])
  })
})
