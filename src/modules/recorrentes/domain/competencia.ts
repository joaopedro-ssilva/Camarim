/**
 * O mês de um custo fixo como CONTA a pagar. Puro, sem I/O.
 *
 * O custo fixo é uma linha só; a conta é "aluguel de novembro". Essas contas não
 * são gravadas: nascem da vigência e do livro de pagamentos, então mudar o custo
 * não deixa doze linhas futuras para corrigir, e nenhum job precisa criá-las.
 */
import { primeiroDiaDoMes, somarDias, type DataISO } from '@/lib/dates'
import { vencimentoNoMes, vigenteNoMes, type VigenciaDeCusto } from './recorrente'

/** Até quantos dias à frente uma conta do mês seguinte já aparece na fila. */
export const DIAS_DE_ANTECEDENCIA = 7

/** Teto de segurança contra uma vigência absurda (dez anos de meses). */
const MAXIMO_DE_MESES = 120

export interface CustoParaCobrar extends VigenciaDeCusto {
  valorCentavos: number
  diaVencimento: number | null
  /** Primeiro mês que a fila cobra. Antes dele, ninguém registrou pagamento. */
  pagarDesde: DataISO
}

export interface LancamentoDoMes {
  valorCentavos: number
  quita: boolean
}

export interface SituacaoDoMes {
  pagoCentavos: number
  emAbertoCentavos: number
  quitado: boolean
  /** Encerrado sem sair dinheiro: "não houve este mês". */
  dispensado: boolean
}

function partes(dia: DataISO): { ano: number; mes: number } {
  return { ano: Number(dia.slice(0, 4)), mes: Number(dia.slice(5, 7)) }
}

function mesSeguinte({ ano, mes }: { ano: number; mes: number }) {
  return mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 }
}

/** Primeiro dia do mês daquela data. */
export function competenciaDe(dia: DataISO): DataISO {
  const { ano, mes } = partes(dia)
  return primeiroDiaDoMes(ano, mes)
}

/**
 * De que mês um custo novo começa a ser cobrado: o atual ou, se ele só começa
 * depois, o do início. Nunca um mês passado (ver `pagarDesde` no schema).
 */
export function primeiroMesCobrado(vigenciaInicio: DataISO, hoje: DataISO): DataISO {
  const inicio = competenciaDe(vigenciaInicio)
  const atual = competenciaDe(hoje)
  return inicio > atual ? inicio : atual
}

/**
 * Os meses que a fila deve considerar para este custo, em ordem.
 *
 * Vai até o mês corrente. O seguinte só entra se o vencimento dele já estiver a
 * até sete dias: no dia 28, o aluguel do dia 5 é a conta da semana que vem.
 */
export function competenciasACobrar(custo: CustoParaCobrar, hoje: DataISO): DataISO[] {
  if (!custo.ativo) return []

  const limite = somarDias(hoje, DIAS_DE_ANTECEDENCIA)
  const atual = competenciaDe(hoje)
  const inicioDaVigencia = competenciaDe(custo.vigenciaInicio)
  const primeiro = custo.pagarDesde > inicioDaVigencia ? custo.pagarDesde : inicioDaVigencia

  const meses: DataISO[] = []
  let cursor = partes(primeiro)
  for (let volta = 0; volta < MAXIMO_DE_MESES; volta += 1) {
    const competencia = primeiroDiaDoMes(cursor.ano, cursor.mes)
    if (competencia > competenciaDe(limite)) break

    if (vigenteNoMes(custo, cursor.ano, cursor.mes)) {
      if (competencia <= atual) {
        meses.push(competencia)
      } else {
        const vencimento = vencimentoNoMes(custo.diaVencimento, cursor.ano, cursor.mes)
        if (vencimento !== null && vencimento <= limite) meses.push(competencia)
      }
    }
    cursor = mesSeguinte(cursor)
  }
  return meses
}

/**
 * Como está o mês. A marca `quita` decide, e não a soma: aumentar o aluguel em
 * janeiro não pode reabrir novembro, que foi pago pelo valor da época.
 */
export function situacaoDoMes(
  valorCentavos: number,
  lancamentos: ReadonlyArray<LancamentoDoMes>,
): SituacaoDoMes {
  const pagoCentavos = lancamentos.reduce((soma, item) => soma + item.valorCentavos, 0)
  const quitado = lancamentos.some((item) => item.quita)
  return {
    pagoCentavos,
    emAbertoCentavos: quitado ? 0 : Math.max(0, valorCentavos - pagoCentavos),
    quitado,
    dispensado: quitado && pagoCentavos === 0,
  }
}

/** Este pagamento encerra o mês? Sozinho ou somado aos anteriores. */
export function pagamentoQuitaOMes(
  valorDoCusto: number,
  pagoAntes: number,
  valorAgora: number,
  telaDisseQueQuita: boolean,
): boolean {
  return telaDisseQueQuita || pagoAntes + valorAgora >= valorDoCusto
}

/** O dia do vencimento daquela competência. */
export function vencimentoDaCompetencia(
  diaVencimento: number | null,
  competencia: DataISO,
): DataISO | null {
  const { ano, mes } = partes(competencia)
  return vencimentoNoMes(diaVencimento, ano, mes)
}

/** Esta competência existe para este custo? Protege a rota de um mês inventado. */
export function competenciaValida(custo: VigenciaDeCusto, competencia: DataISO): boolean {
  if (competencia.slice(8, 10) !== '01') return false
  const { ano, mes } = partes(competencia)
  return vigenteNoMes({ ...custo, ativo: true }, ano, mes)
}
