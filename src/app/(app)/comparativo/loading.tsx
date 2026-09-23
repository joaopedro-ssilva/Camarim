import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto do comparativo. Único indicador de carregamento da tela (seção 7):
 * a primeira busca. A geometria acompanha a tela real — cabeçalho, barra de
 * vidro, gráfico em vidro com a mesma altura e a tabela sólida.
 */
export default function CarregandoComparativo() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando o comparativo"
      className="mx-auto flex w-full max-w-rota flex-col gap-6 px-4 pb-10 pt-6 sm:px-10 sm:pt-8.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <Esqueleto className="h-7 w-44" />
          <Esqueleto className="mt-2 h-3.5 w-72" />
        </div>
        <Esqueleto className="h-11 w-44 rounded-[var(--raio)]" />
      </div>
      <Esqueleto className="h-14 w-full max-w-[40rem] rounded-[18px]" />
      <div className="vidro rounded-[var(--raio-grande)] px-6.5 py-5.5">
        <Esqueleto className="h-3 w-44" />
        <Esqueleto className="mt-5 h-44 w-full" />
      </div>
      <div className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {[0, 1, 2, 3, 4, 5].map((linha) => (
          <div key={linha} className="flex items-center gap-4 border-b border-linha-sutil px-6 py-4">
            <Esqueleto className="size-9 shrink-0 rounded-[10px]" />
            <Esqueleto className="h-4 flex-1" />
            <Esqueleto className="h-4 w-24" />
            <Esqueleto className="h-4 w-24" />
            <Esqueleto className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  )
}
