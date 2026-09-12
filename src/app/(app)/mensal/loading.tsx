import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto do mensal. Único indicador de carregamento permitido na tela
 * (seção 9): a primeira busca. Trocar de mês depois disso é local.
 */
export default function CarregandoMensal() {
  return (
    <div aria-busy="true" aria-label="Carregando a apuração mensal" className="mx-auto w-full max-w-rota">
      <header className="flex items-start justify-between gap-3 border-b border-linha px-4 py-4 sm:px-6">
        <div>
          <Esqueleto className="h-5 w-28" />
          <Esqueleto className="mt-1.5 h-3.5 w-80" />
        </div>
        <Esqueleto className="h-9 w-40" />
      </header>

      <div className="flex items-center gap-2 border-b border-linha bg-afundado px-4 py-2 sm:px-6">
        <Esqueleto className="h-8 w-44" />
      </div>

      <section className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,30rem)_minmax(0,1fr)] lg:gap-10">
        <div>
          <Esqueleto className="h-3.5 w-32" />
          <Esqueleto className="mt-2 h-10 w-64" />
          <div className="mt-5 max-w-md">
            {[0, 1, 2].map((linha) => (
              <div key={linha} className="flex items-center justify-between gap-4 py-2.5">
                <Esqueleto className="h-3.5 w-28" />
                <Esqueleto className="h-3.5 w-24" />
              </div>
            ))}
          </div>
        </div>
        <div>
          <Esqueleto className="h-3.5 w-56" />
          <div className="mt-3 flex h-[104px] items-end gap-1">
            {[48, 72, 35, 90, 61, 44, 80, 55, 68, 39, 84, 70].map((altura, indice) => (
              <Esqueleto key={indice} className="flex-1" style={{ height: `${altura}%` }} />
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 pb-6 sm:px-6">
        <div className="overflow-hidden rounded-[var(--raio-grande)] border border-linha bg-elevado">
          <div className="px-4 py-3">
            <Esqueleto className="h-4 w-28" />
          </div>
          {[0, 1, 2].map((linha) => (
            <div
              key={linha}
              className="flex items-center justify-between gap-3 border-t border-linha-sutil px-4 py-3"
            >
              <Esqueleto className="h-3.5 w-64" />
              <Esqueleto className="h-3.5 w-24" />
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
