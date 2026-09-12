import { Esqueleto } from '@/components/ui/basicos'

/**
 * Esqueleto do início.
 *
 * Este é o único indicador de carregamento permitido pela regra de aceite da
 * seção 9: a primeira busca de um dado ainda não carregado. Depois disso, toda
 * interação da tela é local ou otimista.
 *
 * O esqueleto tem a MESMA estrutura da tela real — mesma altura de cabeçalho,
 * mesma cifra, mesmas três colunas, mesmo número de linhas. Um esqueleto com
 * geometria diferente produz um salto no momento em que o conteúdo chega, que é
 * pior do que não ter esqueleto nenhum.
 */
export default function CarregandoInicio() {
  return (
    <div aria-busy="true" aria-label="carregando o início">
      <header className="flex items-start justify-between gap-3 border-b border-linha px-4 py-3 sm:px-5">
        <div>
          <Esqueleto className="h-[17px] w-16" />
          <Esqueleto className="mt-1.5 h-3 w-48" />
        </div>
        <Esqueleto className="h-8 w-28" />
      </header>

      <section className="px-4 py-5 sm:px-5">
        <Esqueleto className="h-3 w-28" />
        <Esqueleto className="mt-2 h-8 w-56" />
        <div className="mt-4 max-w-2xl">
          <div className="flex items-center gap-3 py-1">
            <Esqueleto className="h-3 w-[68px] shrink-0" />
            <Esqueleto className="h-1.5 flex-1" />
            <Esqueleto className="h-3 w-32 shrink-0" />
          </div>
          <div className="flex items-center gap-3 py-1">
            <Esqueleto className="h-3 w-[68px] shrink-0" />
            <Esqueleto className="h-1.5 flex-1" />
            <Esqueleto className="h-3 w-32 shrink-0" />
          </div>
        </div>
        <Esqueleto className="mt-3 h-3 w-64" />
      </section>

      <div className="grid divide-y divide-[var(--linha)] border-y border-linha sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[0, 1, 2].map((coluna) => (
          <div key={coluna} className="px-4 py-3 sm:px-5">
            <Esqueleto className="h-3 w-24" />
            <Esqueleto className="mt-2 h-5 w-32" />
            <Esqueleto className="mt-1.5 h-3 w-20" />
          </div>
        ))}
      </div>

      <div className="px-4 py-2.5 sm:px-5">
        <Esqueleto className="h-4 w-20" />
      </div>

      <ul className="border-t border-linha">
        {[0, 1, 2, 3, 4].map((linha) => (
          <li
            key={linha}
            className="flex items-center gap-3 border-b border-linha-sutil px-4 py-2.5 last:border-0 sm:px-5"
          >
            <Esqueleto className="h-3 w-[86px] shrink-0" />
            <Esqueleto className="hidden h-3 w-[112px] shrink-0 sm:block" />
            <Esqueleto className="h-3.5 flex-1" />
            <Esqueleto className="h-4 w-16 shrink-0" />
            <Esqueleto className="h-3.5 w-[104px] shrink-0" />
          </li>
        ))}
      </ul>
    </div>
  )
}
