/**
 * Fuso horário e virada de dia.
 *
 * O problema concreto: festa de sexta termina sábado de manhã. Um evento nunca
 * é uma data — é sempre um intervalo com início e fim.
 *
 * Regras:
 *  - No banco, timestamptz sempre em UTC. Coluna `date` é dia civil puro,
 *    string 'AAAA-MM-DD', e nunca vira Date.
 *  - Nada aqui usa new Date() para decidir em que dia uma coisa cai. Toda
 *    conversão passa por Intl.DateTimeFormat com timeZone explícito.
 *  - O Brasil não tem horário de verão desde 2019, mas as funções são escritas
 *    para offset variável mesmo assim: o custo é zero e a alternativa é uma
 *    bomba-relógio se a lei mudar.
 */

export const TIMEZONE_PADRAO = 'America/Sao_Paulo'

/** Dia civil, sem hora. Formato ISO 'AAAA-MM-DD'. */
export type DataISO = string

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'] as const
const MESES_CURTOS = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const
const MESES_LONGOS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
] as const

interface PartesLocais {
  ano: number
  mes: number
  dia: number
  hora: number
  minuto: number
  segundo: number
}

const cacheFormatadores = new Map<string, Intl.DateTimeFormat>()

function formatadorPartes(timezone: string): Intl.DateTimeFormat {
  const existente = cacheFormatadores.get(timezone)
  if (existente) return existente
  const criado = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  cacheFormatadores.set(timezone, criado)
  return criado
}

/** Decompõe um instante UTC nas partes do calendário local do timezone. */
export function partesNoTimezone(instante: Date, timezone = TIMEZONE_PADRAO): PartesLocais {
  const partes = formatadorPartes(timezone).formatToParts(instante)
  const buscar = (tipo: Intl.DateTimeFormatPartTypes): number => {
    const parte = partes.find((p) => p.type === tipo)
    return parte ? Number(parte.value) : 0
  }
  // hour12:false devolve 24 para meia-noite em alguns runtimes.
  const hora = buscar('hour')
  return {
    ano: buscar('year'),
    mes: buscar('month'),
    dia: buscar('day'),
    hora: hora === 24 ? 0 : hora,
    minuto: buscar('minute'),
    segundo: buscar('second'),
  }
}

/** Deslocamento do timezone, em ms, no instante dado. -3h => -10800000. */
export function deslocamentoMs(instante: Date, timezone = TIMEZONE_PADRAO): number {
  const p = partesNoTimezone(instante, timezone)
  const comoUtc = Date.UTC(p.ano, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo)
  // Zera os milissegundos dos dois lados antes de comparar.
  return comoUtc - Math.floor(instante.getTime() / 1000) * 1000
}

/**
 * Converte hora local do usuário para o instante UTC a gravar.
 * Recebe 'AAAA-MM-DDTHH:mm' (o valor de um <input type="datetime-local">).
 * A dupla passada resolve o caso de a conversão cair em mudança de offset.
 */
export function localParaUtc(localISO: string, timezone = TIMEZONE_PADRAO): Date {
  const casado = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/.exec(localISO)
  if (!casado) throw new Error(`data local inválida: ${localISO}`)
  const comoSeFosseUtc = Date.UTC(
    Number(casado[1]),
    Number(casado[2]) - 1,
    Number(casado[3]),
    Number(casado[4]),
    Number(casado[5]),
    Number(casado[6] ?? '0'),
  )
  const primeiroPalpite = comoSeFosseUtc - deslocamentoMs(new Date(comoSeFosseUtc), timezone)
  const ajustado = comoSeFosseUtc - deslocamentoMs(new Date(primeiroPalpite), timezone)
  return new Date(ajustado)
}

/** Valor para preencher um <input type="datetime-local"> a partir do UTC. */
export function utcParaInputLocal(instante: Date, timezone = TIMEZONE_PADRAO): string {
  const p = partesNoTimezone(instante, timezone)
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}T${dois(p.hora)}:${dois(p.minuto)}`
}

function dois(n: number): string {
  return String(n).padStart(2, '0')
}

// --------------------------------------------------------------------------
// Dia civil ('AAAA-MM-DD') — aritmética em string, sem Date
// --------------------------------------------------------------------------

const PADRAO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

export function ehDataISO(valor: string): valor is DataISO {
  return PADRAO_DATA.test(valor)
}

function partesData(data: DataISO): [number, number, number] {
  const casado = PADRAO_DATA.exec(data)
  if (!casado) throw new Error(`data inválida: ${data}`)
  return [Number(casado[1]), Number(casado[2]), Number(casado[3])]
}

/** Hoje no fuso da organização, como dia civil. */
export function hojeISO(timezone = TIMEZONE_PADRAO, agora = new Date()): DataISO {
  const p = partesNoTimezone(agora, timezone)
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`
}

/** Dia civil de um instante UTC, no fuso da organização. */
export function dataISODeInstante(instante: Date, timezone = TIMEZONE_PADRAO): DataISO {
  const p = partesNoTimezone(instante, timezone)
  return `${p.ano}-${dois(p.mes)}-${dois(p.dia)}`
}

export function somarDias(data: DataISO, dias: number): DataISO {
  const [ano, mes, dia] = partesData(data)
  const base = Date.UTC(ano, mes - 1, dia)
  const movido = new Date(base + dias * 86_400_000)
  return `${movido.getUTCFullYear()}-${dois(movido.getUTCMonth() + 1)}-${dois(movido.getUTCDate())}`
}

/** Diferença em dias inteiros entre dois dias civis (b - a). */
export function diferencaEmDias(a: DataISO, b: DataISO): number {
  const [aa, am, ad] = partesData(a)
  const [ba, bm, bd] = partesData(b)
  return Math.round((Date.UTC(ba, bm - 1, bd) - Date.UTC(aa, am - 1, ad)) / 86_400_000)
}

/** 0 = domingo, 6 = sábado. */
export function diaDaSemana(data: DataISO): number {
  const [ano, mes, dia] = partesData(data)
  return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()
}

/** Domingo da semana que contém a data. Base da grade do cronograma. */
export function inicioDaSemana(data: DataISO): DataISO {
  return somarDias(data, -diaDaSemana(data))
}

export function primeiroDiaDoMes(ano: number, mes: number): DataISO {
  return `${ano}-${dois(mes)}-01`
}

export function ultimoDiaDoMes(ano: number, mes: number): DataISO {
  const proximo = mes === 12 ? Date.UTC(ano + 1, 0, 1) : Date.UTC(ano, mes, 1)
  const ultimo = new Date(proximo - 86_400_000)
  return `${ultimo.getUTCFullYear()}-${dois(ultimo.getUTCMonth() + 1)}-${dois(ultimo.getUTCDate())}`
}

// --------------------------------------------------------------------------
// Intervalos para agregação
// --------------------------------------------------------------------------

export interface IntervaloUtc {
  inicio: Date
  /** Exclusivo: use `>= inicio and < fim` nas queries. */
  fim: Date
}

/**
 * Janela UTC que corresponde ao mês civil do fuso da organização.
 * É o que a apuração mensal e o dashboard usam para filtrar por data_inicio.
 */
export function intervaloDoMes(ano: number, mes: number, timezone = TIMEZONE_PADRAO): IntervaloUtc {
  const inicio = localParaUtc(`${primeiroDiaDoMes(ano, mes)}T00:00:00`, timezone)
  const proximoAno = mes === 12 ? ano + 1 : ano
  const proximoMes = mes === 12 ? 1 : mes + 1
  const fim = localParaUtc(`${primeiroDiaDoMes(proximoAno, proximoMes)}T00:00:00`, timezone)
  return { inicio, fim }
}

/** Os N meses que terminam no mês corrente, do mais antigo para o mais novo. */
export function ultimosMeses(
  quantidade: number,
  timezone = TIMEZONE_PADRAO,
  agora = new Date(),
): Array<{ ano: number; mes: number }> {
  const atual = partesNoTimezone(agora, timezone)
  const meses: Array<{ ano: number; mes: number }> = []
  for (let i = quantidade - 1; i >= 0; i -= 1) {
    const deslocado = atual.mes - 1 - i
    const ano = atual.ano + Math.floor(deslocado / 12)
    const mes = ((deslocado % 12) + 12) % 12
    meses.push({ ano, mes: mes + 1 })
  }
  return meses
}

// --------------------------------------------------------------------------
// Exibição
// --------------------------------------------------------------------------

/** '12/09/2026' */
export function formatarData(
  valor: Date | DataISO | null | undefined,
  timezone = TIMEZONE_PADRAO,
): string {
  if (valor == null) return '—'
  const p =
    typeof valor === 'string'
      ? (() => {
          const [ano, mes, dia] = partesData(valor)
          return { ano, mes, dia }
        })()
      : partesNoTimezone(valor, timezone)
  return `${dois(p.dia)}/${dois(p.mes)}/${p.ano}`
}

/** 'sex, 12 set' */
export function formatarDataCurta(
  valor: Date | DataISO | null | undefined,
  timezone = TIMEZONE_PADRAO,
): string {
  if (valor == null) return '—'
  const dataISO = typeof valor === 'string' ? valor : dataISODeInstante(valor, timezone)
  const [, mes, dia] = partesData(dataISO)
  return `${DIAS_CURTOS[diaDaSemana(dataISO)]}, ${dia} ${MESES_CURTOS[mes - 1]}`
}

/** '22h00' — hora cheia sem ':00' pendurado é o que se lê mais rápido. */
export function formatarHora(instante: Date, timezone = TIMEZONE_PADRAO): string {
  const p = partesNoTimezone(instante, timezone)
  return `${dois(p.hora)}h${dois(p.minuto)}`
}

/** '12/09/2026 22h00' */
export function formatarDataHora(
  instante: Date | null | undefined,
  timezone = TIMEZONE_PADRAO,
): string {
  if (instante == null) return '—'
  return `${formatarData(instante, timezone)} ${formatarHora(instante, timezone)}`
}

/** 'setembro de 2026' */
export function formatarMesAno(ano: number, mes: number): string {
  return `${MESES_LONGOS[mes - 1]} de ${ano}`
}

/** 'set/26' — para eixo de gráfico. */
export function formatarMesCurto(ano: number, mes: number): string {
  return `${MESES_CURTOS[mes - 1]}/${String(ano).slice(2)}`
}

/**
 * O intervalo do evento em uma linha, deixando a virada de dia explícita.
 *  mesmo dia:      'sex, 12 set · 22h00 às 04h00'
 *  dias diferentes: 'sex, 12 set 22h00 → sáb, 13 set 05h00'
 */
export function formatarIntervaloEvento(
  inicio: Date,
  fim: Date,
  timezone = TIMEZONE_PADRAO,
): string {
  const diaInicio = dataISODeInstante(inicio, timezone)
  const diaFim = dataISODeInstante(fim, timezone)
  const horaInicio = formatarHora(inicio, timezone)
  const horaFim = formatarHora(fim, timezone)
  if (diaInicio === diaFim) {
    return `${formatarDataCurta(diaInicio)} · ${horaInicio} às ${horaFim}`
  }
  return `${formatarDataCurta(diaInicio)} ${horaInicio} → ${formatarDataCurta(diaFim)} ${horaFim}`
}

/** 'em 3 dias', 'ontem', 'hoje'. Usado em contas a pagar e próximos eventos. */
export function distanciaEmDias(alvo: DataISO, referencia: DataISO): string {
  const dias = diferencaEmDias(referencia, alvo)
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'amanhã'
  if (dias === -1) return 'ontem'
  if (dias > 0) return `em ${dias} dias`
  return `há ${Math.abs(dias)} dias`
}
