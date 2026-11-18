import { GraficoDeBarras, type BarraDoGrafico } from '@/components/ui/grafico-de-barras'
import { formatarValorCompacto } from '@/lib/money'

export interface MesNoGrafico {
  ano: number
  mes: number
  rotulo: string
  resultado: number
  /** O mês que a tela está mostrando. Ganha o gel lima. */
  atual: boolean
}

/**
 * Evolução do resultado nos últimos meses — adaptador sobre `GraficoDeBarras`,
 * que traduz mês em barra e nada mais.
 */
export function GraficoDeMeses({
  meses,
  legenda = 'Últimos doze meses',
}: {
  meses: MesNoGrafico[]
  legenda?: string
}) {
  const barras: BarraDoGrafico[] = meses.map((mes) => ({
    id: `${mes.ano}-${mes.mes}`,
    rotulo: mes.rotulo,
    rotuloCurto: mes.rotulo.slice(0, 1).toUpperCase(),
    valor: mes.resultado,
    destaque: mes.atual,
    titulo: `${mes.rotulo}/${mes.ano}: ${formatarValorCompacto(mes.resultado)}`,
  }))

  return <GraficoDeBarras barras={barras} legenda={legenda} />
}
