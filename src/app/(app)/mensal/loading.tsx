import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto da apuração mensal, com a geometria da tela real: cabeçalho,
 * navegação de mês, sobra em vidro e a lista de custos fixos.
 */
export default function CarregandoMensal() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando a apuração mensal"
      className="mx-auto flex w-full max-w-rota flex-col gap-6 px-4 pb-10 pt-6 sm:px-10 sm:pt-8.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <Esqueleto className="h-7 w-32" />
          <Esqueleto className="mt-2 h-3.5 w-96 max-w-full" />
        </div>
        <Esqueleto className="h-11 w-44 rounded-[var(--raio)]" />
      </div>
      <Esqueleto className="h-14 w-full max-w-[29rem] rounded-[18px]" />
      <div className="vidro grid gap-8 rounded-[var(--raio-grande)] px-7 py-6 @4xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Esqueleto className="h-3 w-28" />
          <Esqueleto className="h-12 w-64" />
          <Esqueleto className="h-4 w-full" />
          <Esqueleto className="h-4 w-full" />
          <Esqueleto className="h-4 w-full" />
        </div>
        <Esqueleto className="h-44 w-full" />
      </div>
      <div className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {[0, 1, 2, 3].map((linha) => (
          <div key={linha} className="flex items-center gap-4 border-b border-linha-sutil px-6 py-4">
            <Esqueleto className="h-4 flex-1" />
            <Esqueleto className="h-6 w-24 rounded-[8px]" />
            <Esqueleto className="h-4 w-24" />
            <Esqueleto className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  )
}
