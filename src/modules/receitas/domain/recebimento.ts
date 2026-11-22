/**
 * Vender não é receber. Regras puras do "quando o dinheiro cai".
 *
 * `valor_realizado_centavos` responde quanto a festa fez, e é ele que entra no
 * resultado. As duas datas respondem outra pergunta: esse dinheiro já está na
 * conta? Sem prazo, a receita entrou na hora, que é o caso de quase toda linha.
 */

export interface ReceitaComPrazo {
  valorPrevistoCentavos: number
  valorRealizadoCentavos: number | null
  recebeEm: string | null
  recebidoEm: string | null
}

export type SituacaoDoRecebimento = 'sem-prazo' | 'aguardando' | 'atrasado' | 'caiu'

/** Tem prazo e o dinheiro ainda não caiu. É a definição da fila "A receber". */
export function aguardandoRecebimento(receita: ReceitaComPrazo): boolean {
  return receita.recebeEm !== null && receita.recebidoEm === null
}

export function situacaoDoRecebimento(receita: ReceitaComPrazo, hoje: string): SituacaoDoRecebimento {
  if (receita.recebidoEm !== null) return 'caiu'
  if (receita.recebeEm === null) return 'sem-prazo'
  return receita.recebeEm < hoje ? 'atrasado' : 'aguardando'
}

/** Quanto se espera que caia: o que a festa fez ou, antes disso, o previsto. */
export function valorAReceber(receita: ReceitaComPrazo): number {
  return receita.valorRealizadoCentavos ?? receita.valorPrevistoCentavos
}

/**
 * O "A receber" do rodapé da grade: o previsto que ainda não virou venda, mais o
 * que já foi vendido e não caiu. Sem a segunda parte, um repasse em D+30 sumiria
 * do total no momento em que a venda fosse lançada.
 */
export function totalAReceberDaFesta(receitas: ReadonlyArray<ReceitaComPrazo>): number {
  const previsto = receitas.reduce((soma, linha) => soma + linha.valorPrevistoCentavos, 0)
  const realizado = receitas.reduce((soma, linha) => soma + (linha.valorRealizadoCentavos ?? 0), 0)
  const vendidoSemCair = receitas
    .filter(aguardandoRecebimento)
    .reduce((soma, linha) => soma + (linha.valorRealizadoCentavos ?? 0), 0)
  return Math.max(0, previsto - realizado) + vendidoSemCair
}
