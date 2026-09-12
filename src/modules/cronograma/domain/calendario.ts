/**
 * A grade do calendário, gerada à mão. Sem I/O e sem biblioteca.
 *
 * A especificação veta FullCalendar, react-big-calendar e similares — e com
 * razão: o que este produto precisa é uma grade de sete colunas com chips nos
 * dias, não um motor de agendamento com arrastar, recorrência e fuso próprio.
 * As funções abaixo são o calendário inteiro, e cabem numa tela.
 *
 * Tudo opera em dia civil (`'AAAA-MM-DD'`). Nenhum `Date` é construído para
 * lógica de fuso — a conversão instante ↔ dia acontece na borda, em lib/dates.
 */
import {
  diferencaEmDias,
  inicioDaSemana,
  primeiroDiaDoMes,
  somarDias,
  ultimoDiaDoMes,
  type DataISO,
} from '@/lib/dates'

export interface DiaDaGrade {
  data: DataISO
  /** false = dia de outro mês, mostrado esmaecido para fechar a semana. */
  doMes: boolean
  /** false = fora da janela da campanha; não aceita post. */
  naJanela: boolean
}

export interface MesDaGrade {
  ano: number
  mes: number
  /** Sempre múltiplo de 7, começando no domingo. */
  dias: DiaDaGrade[]
}

/**
 * Os meses que a janela da campanha atravessa, cada um como grade fechada de
 * semanas inteiras.
 *
 * Uma campanha de 18 de setembro a 3 de outubro rende DOIS meses, e não uma
 * fita contínua de 16 dias: o produtor pensa em "a semana do dia 20", e uma
 * fita solta não dá essa âncora. Os dias fora da janela vêm marcados em vez de
 * omitidos, porque a grade precisa fechar a semana para as colunas alinharem.
 */
export function gradeDaCampanha(inicio: DataISO, fim: DataISO): MesDaGrade[] {
  if (fim < inicio) return []

  const meses: MesDaGrade[] = []
  const [anoFinal, mesFinal] = partes(fim)

  let [ano, mes] = partes(inicio)

  // Guarda de sanidade: uma campanha não passa de alguns meses, e um laço
  // aberto sobre data mal formada travaria a renderização do servidor.
  for (let volta = 0; volta < 24; volta += 1) {
    meses.push({ ano, mes, dias: gradeDoMes(ano, mes, inicio, fim) })
    if (ano === anoFinal && mes === mesFinal) break
    if (mes === 12) {
      ano += 1
      mes = 1
    } else {
      mes += 1
    }
  }

  return meses
}

/** Uma grade de mês: do domingo anterior ao dia 1 até fechar a última semana. */
export function gradeDoMes(
  ano: number,
  mes: number,
  janelaInicio: DataISO,
  janelaFim: DataISO,
): DiaDaGrade[] {
  const primeiro = primeiroDiaDoMes(ano, mes)
  const ultimo = ultimoDiaDoMes(ano, mes)

  const comeco = inicioDaSemana(primeiro)
  // O fim da grade é o sábado da semana do último dia: 6 menos o dia da semana.
  const fim = somarDias(inicioDaSemana(ultimo), 6)

  const total = diferencaEmDias(comeco, fim) + 1
  const dias: DiaDaGrade[] = []

  for (let passo = 0; passo < total; passo += 1) {
    const data = somarDias(comeco, passo)
    dias.push({
      data,
      doMes: data >= primeiro && data <= ultimo,
      naJanela: data >= janelaInicio && data <= janelaFim,
    })
  }

  return dias
}

/**
 * Desloca a campanha inteira preservando a distância de cada post até o começo.
 *
 * É o que a duplicação de evento precisa (seção 8): a campanha da festa nova
 * repete o mesmo ritmo — "teaser 10 dias antes, lineup 3 dias antes" — só que
 * ancorado na data nova. Deslocar por diferença de dias, e não recalcular a
 * partir do evento, preserva inclusive o post que caía depois da festa.
 */
export function deslocamentoEntre(origemInicio: DataISO, destinoInicio: DataISO): number {
  return diferencaEmDias(origemInicio, destinoInicio)
}

/**
 * Quantos dias faltam da data do post até o evento.
 *
 * Negativo = depois do evento (agradecimento, teaser da próxima). É o número
 * que o produtor realmente usa para decidir se o post está na hora certa.
 */
export function diasAteOEvento(dataDoPost: DataISO, dataDoEvento: DataISO): number {
  return diferencaEmDias(dataDoPost, dataDoEvento)
}

function partes(data: DataISO): [number, number] {
  return [Number(data.slice(0, 4)), Number(data.slice(5, 7))]
}

/** Nomes das colunas. Domingo primeiro, como todo calendário brasileiro. */
export const DIAS_DA_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const
