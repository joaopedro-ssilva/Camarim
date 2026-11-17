import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto do início — o único indicador de carregamento permitido pela regra
 * de aceite (seção 7): a primeira busca de um dado ainda não carregado.
 *
 * Tem a MESMA geometria da tela real: cabeçalho, card-herói de vidro, três
 * indicadores e a agenda. Esqueleto com outra forma produz um salto quando o
 * conteúdo chega, que é pior do que esqueleto nenhum.
 */
export default function CarregandoInicio() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando o início"
      className="mx-auto flex w-full max-w-rota flex-col gap-6 px-4 pb-10 pt-6 sm:px-10 sm:pt-8.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <Esqueleto className="h-7 w-28" />
          <Esqueleto className="mt-2 h-3.5 w-48" />
        </div>
        <Esqueleto className="h-11 w-40 rounded-[var(--raio)]" />
      </div>

      <div className="vidro grid gap-8 rounded-[var(--raio-grande)] px-7 py-6 @4xl:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Esqueleto className="h-3 w-32" />
          <Esqueleto className="h-12 w-72" />
          <Esqueleto className="h-2.5 w-full" />
          <Esqueleto className="h-2.5 w-full" />
          <Esqueleto className="h-3 w-56" />
        </div>
        <Esqueleto className="h-36 w-full" />
      </div>

      <div className="grid gap-5 @2xl:grid-cols-3">
        {[0, 1, 2].map((indice) => (
          <div key={indice} className="vidro flex flex-col gap-4 rounded-[20px] px-5.5 py-5">
            <Esqueleto className="h-9 w-40" />
            <Esqueleto className="h-7 w-44" />
            <Esqueleto className="h-3 w-36" />
          </div>
        ))}
      </div>

      <div className="solido overflow-hidden rounded-[var(--raio-grande)]">
        <div className="px-6 py-5">
          <Esqueleto className="h-5 w-24" />
        </div>
        {[0, 1, 2, 3, 4].map((linha) => (
          <div key={linha} className="flex items-center gap-4 border-t border-linha-sutil px-6 py-4">
            <Esqueleto className="h-3.5 w-20" />
            <Esqueleto className="hidden h-3.5 w-28 sm:block" />
            <Esqueleto className="size-9 shrink-0 rounded-[10px]" />
            <Esqueleto className="h-4 flex-1" />
            <Esqueleto className="h-5 w-24 rounded-full" />
            <Esqueleto className="h-4 w-28" />
          </div>
        ))}
      </div>
    </div>
  )
}
