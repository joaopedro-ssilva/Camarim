import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto do comparativo.
 *
 * Único indicador de carregamento permitido na tela (seção 9): a primeira
 * busca. Depois disso, período e ordenação são locais e instantâneos.
 *
 * A geometria acompanha a tela real — cabeçalho, barra de filtro, área do
 * gráfico com a mesma altura, e a moldura da tabela. Esqueleto com geometria
 * diferente produz um salto quando o conteúdo chega, o que é pior do que não
 * ter esqueleto.
 */
export default function CarregandoComparativo() {
  return (
    <div aria-busy="true" aria-label="Carregando o comparativo" className="mx-auto w-full max-w-rota">
      <header className="flex items-start justify-between gap-3 border-b border-linha px-4 py-4 sm:px-6">
        <div>
          <Esqueleto className="h-5 w-40" />
          <Esqueleto className="mt-1.5 h-3.5 w-64" />
        </div>
        <Esqueleto className="h-9 w-40" />
      </header>

      <div className="flex items-center gap-2 border-b border-linha bg-afundado px-4 py-2 sm:px-6">
        <Esqueleto className="h-8 w-44" />
      </div>

      <section className="px-4 py-6 sm:px-6">
        <Esqueleto className="h-3.5 w-48" />
        <div className="mt-3 flex h-[132px] items-end gap-1">
          {[62, 84, 40, 96, 71, 55, 88, 47].map((altura, indice) => (
            <Esqueleto key={indice} className="flex-1" style={{ height: `${altura}%` }} />
          ))}
        </div>
      </section>

      <section className="px-4 pb-6 sm:px-6">
        <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
          <div className="border-b border-linha bg-afundado px-4 py-2">
            <Esqueleto className="h-3 w-full max-w-md" />
          </div>
          {[0, 1, 2, 3, 4, 5].map((linha) => (
            <div
              key={linha}
              className="flex items-center gap-3 border-b border-linha-sutil px-4 py-3 last:border-0"
            >
              <Esqueleto className="h-3.5 flex-1" />
              <Esqueleto className="hidden h-3.5 w-20 shrink-0 sm:block" />
              <Esqueleto className="h-3.5 w-24 shrink-0" />
              <Esqueleto className="h-3.5 w-24 shrink-0" />
              <Esqueleto className="h-3.5 w-16 shrink-0" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
