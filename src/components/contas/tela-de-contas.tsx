'use client'

import { FilaDePagamento } from '@/components/contas/fila-de-pagamento'
import { FilaDeRecebimento } from '@/components/contas/fila-de-recebimento'
import { usePreferencia } from '@/components/providers/preferencias'
import { BarraDeVidro, ControleSegmentado } from '@/components/ui/segmentado'
import type { PendenciaVisivel } from '@/modules/custos/types'
import type { ContaAReceber } from '@/modules/receitas/types'
import type { ContaFixaVisivel } from '@/modules/recorrentes/types'

type Lado = 'pagar' | 'receber'

/**
 * Os dois lados do caixa na mesma rota. Trocar é estado local (seção 7): as duas
 * filas chegam prontas do servidor e nenhuma mostra carregamento.
 */
export function TelaDeContas({
  pendencias,
  fixas,
  aReceber,
  hoje,
  podeEditar,
  podePagarFixos,
}: {
  pendencias: PendenciaVisivel[]
  fixas: ContaFixaVisivel[]
  aReceber: ContaAReceber[]
  hoje: string
  podeEditar: boolean
  podePagarFixos: boolean
}) {
  const [lado, setLado] = usePreferencia<Lado>('contas.lado', 'pagar', ['pagar', 'receber'])

  const alternador = (
    <BarraDeVidro className="self-start">
      <ControleSegmentado
        rotulo="Qual lado do caixa"
        valor={lado}
        aoMudar={setLado}
        opcoes={[
          { valor: 'pagar', rotulo: 'A pagar' },
          { valor: 'receber', rotulo: 'A receber' },
        ]}
      />
    </BarraDeVidro>
  )

  return lado === 'pagar' ? (
    <FilaDePagamento
      inicial={pendencias}
      fixasIniciais={fixas}
      hoje={hoje}
      podeEditar={podeEditar}
      podePagarFixos={podePagarFixos}
      alternador={alternador}
    />
  ) : (
    <FilaDeRecebimento inicial={aReceber} hoje={hoje} podeEditar={podeEditar} alternador={alternador} />
  )
}
