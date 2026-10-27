/**
 * O vocabulário de cenário — UM par de palavras para todo o sistema.
 *
 * Por que isto existe num arquivo só: a aplicação chegou a escrever a MESMA
 * dupla de ideias ("o que eu planejei" × "o que aconteceu") com três pares de
 * palavras diferentes — Orçado/Apurado no Início, Previsto/Pago em custos,
 * Esperado/Recebido em receitas. O percurso de quem chega era ler a mesma
 * pergunta três vezes com palavras novas em cada tela, e o conceito não
 * assentava em nenhuma.
 *
 * Pior: "Pago" significava duas coisas na mesma tela. No resumo do evento era
 * o dinheiro que SAIU DO CAIXA (`valor_pago_centavos`); na coluna da grade,
 * dois centímetros abaixo, era QUANTO O CUSTO ACABOU SENDO
 * (`valor_realizado_centavos`). Um cachê de R$ 1.200 pago pela metade mostrava
 * "600 pago" acima e "1.200" na coluna "Pago".
 *
 * As três decisões que resolvem isso:
 *
 *  1. **O lado do plano tem uma palavra só: `PREVISTO`.** É onde a confusão
 *     morava, e é a palavra que um produtor usa sem pensar.
 *  2. **O lado do que aconteceu segue o VERBO do dinheiro**, que é diferente em
 *     cada direção: custo se PAGA, receita se RECEBE. Forçar uma palavra só
 *     aqui produziria "pago" em linha de receita.
 *  3. **`PAGO` passa a ter um sentido único: dinheiro que saiu do caixa.** O
 *     que o custo acabou sendo chama-se `VALOR_FINAL`, que é o que ele é.
 *
 * Nada aqui toca banco: as colunas continuam `valor_orcado_centavos` e
 * `valor_realizado_centavos`, e o tipo `Cenario` continua 'orcado' | 'realizado'.
 * Renomear coluna não compra clareza nenhuma para o usuário e custa migration.
 *
 * Para trocar o par de palavras depois, troque AQUI e em lugar nenhum mais.
 */

/** O lado do plano. Uma palavra, em custo, receita, Início e comparativo. */
export const PREVISTO = 'Previsto'

/** O que o custo acabou sendo. Não é o que saiu do caixa — isso é `PAGO`. */
export const VALOR_FINAL = 'Valor final'

/** Dinheiro que SAIU do caixa. Só isto se chama pago. */
export const PAGO = 'Pago'

/** Dinheiro que ENTROU no caixa. */
export const RECEBIDO = 'Recebido'

/**
 * O resultado de um evento ou mês já fechado, nos resumos e no comparativo.
 *
 * Continua existindo como terceira palavra de propósito: ali o substantivo é
 * "resultado", e um resultado não se paga nem se recebe — se apura. Trocar por
 * "pago" ou "recebido" num número que é receita menos custo seria errado.
 */
export const APURADO = 'Apurado'

/**
 * Quando o modo orçamento está DESLIGADO existe um valor só por linha, e ele
 * não é previsão nem apuração: é o valor.
 */
export const VALOR_UNICO = 'Valor'
