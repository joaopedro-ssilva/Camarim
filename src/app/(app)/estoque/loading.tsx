import { Esqueleto } from '@/components/ui/basicos'

/** Esqueleto do estoque, com a geometria da tela real. */
export default function CarregandoEstoque() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando o estoque"
      className="mx-auto flex w-full max-w-rota flex-col gap-6 px-4 pb-10 pt-6 sm:px-10 sm:pt-8.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <Esqueleto className="h-7 w-32" />
          <Esqueleto className="mt-2 h-3.5 w-80 max-w-full" />
        </div>
        <Esqueleto className="h-11 w-40 rounded-[var(--raio)]" />
      </div>
      <Esqueleto className="h-28 w-full rounded-[var(--raio-grande)]" />
      <Esqueleto className="h-14 w-full rounded-[18px]" />
      <div className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {[0, 1, 2, 3, 4].map((linha) => (
          <div key={linha} className="flex items-center gap-4 border-b border-linha-sutil px-6 py-4">
            <Esqueleto className="h-4 flex-1" />
            <Esqueleto className="h-4 w-24" />
            <Esqueleto className="h-6 w-24 rounded-[8px]" />
          </div>
        ))}
      </div>
    </div>
  )
}
