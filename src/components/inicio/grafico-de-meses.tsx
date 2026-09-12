import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { formatarValorCompacto } from '@/lib/money'

export interface MesNoGrafico {
  ano: number
  mes: number
  rotulo: string
  resultado: number
  /** O mês que a tela está mostrando. Ganha o acento. */
  atual: boolean
}

/**
 * Evolução do resultado nos últimos meses.
 *
 * Adaptador sobre `GraficoDeBarras`: traduz mês em barra e nada mais. O desenho
 * — base no zero, escala compartilhada, prejuízo em vermelho — mora na peça
 * compartilhada, que o comparativo entre eventos também usa. Duas cópias do
 * mesmo gráfico divergiriam na primeira correção.
 */
export function GraficoDeMeses({ meses }: { meses: MesNoGrafico[] }) {
  const barras: BarraDoGrafico[] = meses.map((mes) => ({
    id: `${mes.ano}-${mes.mes}`,
    rotulo: mes.rotulo,
    valor: mes.resultado,
    destaque: mes.atual,
    titulo: `${mes.rotulo}/${mes.ano}: ${formatarValorCompacto(mes.resultado)}`,
  }))

  return <GraficoDeBarras barras={barras} legenda="Últimos doze meses" />
}
