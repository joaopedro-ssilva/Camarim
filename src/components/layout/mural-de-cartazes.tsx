import { ArteDoCartaz, DESTAQUE_DO_CARTAZ } from '@/components/ui/cartaz'
import type { CorDeIdentidade } from '@/lib/cores'
import { cn } from '@/lib/ui'

/**
 * O mural atrás das telas de entrada (design system, tela Entrar).
 *
 * Uma parede de cartazes inclinada, a 38% — o produto dizendo "isto é noite"
 * antes de qualquer palavra. Os cartazes são FICTÍCIOS e fixos: quem está na
 * tela de entrada ainda não pertence a organização nenhuma, então não há festa
 * real que se possa mostrar. Nomes e casas inventados, nenhum dado de cliente.
 *
 * Dois tipos, como no desenho: o de arte (a mesma `ArteDoCartaz` do cartão de
 * evento) e o tipográfico, com um número ou uma palavra gigante.
 */
type Cartaz =
  | { tipo: 'arte'; data: string; serie: string; edicao: string; casa: string; cor: CorDeIdentidade }
  | { tipo: 'tipografico'; data: string; glifo: string; titulo: string; casa: string; cor: CorDeIdentidade }

const CARTAZES: Cartaz[] = [
  { tipo: 'arte', data: 'SÁB 19.09', serie: 'Noite do', edicao: 'Charme', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'arte', data: 'QUA 09.09', serie: 'Quarta Universitária', edicao: '28/05', casa: 'Bar do Léo', cor: 'lima' },
  { tipo: 'arte', data: 'SÁB 03.10', serie: 'Baile da Orla', edicao: 'Junho', casa: 'Arena Cubo', cor: 'rosa' },
  { tipo: 'arte', data: 'SÁB 26.09', serie: 'Pagode da', edicao: 'Praia', casa: 'Praia Clube', cor: 'ambar' },
  { tipo: 'tipografico', data: 'TER 14.07', glifo: '8', titulo: 'Aniversário da Casa', casa: 'Galpão 7', cor: 'neutra' },
  { tipo: 'arte', data: 'SÁB 05.09', serie: 'Roda de', edicao: 'Samba', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'arte', data: 'QUI 27.08', serie: 'Baile da Orla', edicao: 'Maio', casa: 'Arena Cubo', cor: 'rosa' },
  { tipo: 'tipografico', data: 'SÁB 22.08', glifo: '12', titulo: 'Sunset Eletrônico', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'arte', data: 'QUA 02.09', serie: 'Quarta Universitária', edicao: '21/05', casa: 'Bar do Léo', cor: 'lima' },
  { tipo: 'arte', data: 'SÁB 29.08', serie: 'Festival', edicao: 'de Rap', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'tipografico', data: 'SÁB 26.09', glifo: '#5', titulo: 'Pagode da Praia', casa: 'Praia Clube', cor: 'ambar' },
  { tipo: 'arte', data: 'QUA 29.07', serie: 'Baile da Orla', edicao: 'Abril', casa: 'Arena Cubo', cor: 'rosa' },
  { tipo: 'tipografico', data: 'SÁB 03.10', glifo: 'JUN', titulo: 'Baile da Orla', casa: 'Arena Cubo', cor: 'rosa' },
  { tipo: 'arte', data: 'QUA 16.09', serie: 'Quarta Universitária', edicao: '04/06', casa: 'Bar do Léo', cor: 'lima' },
  { tipo: 'tipografico', data: 'SÁB 19.09', glifo: '15', titulo: 'Noite do Charme', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'arte', data: 'SÁB 22.08', serie: 'Sunset', edicao: 'Eletrônico', casa: 'Galpão 7', cor: 'violeta' },
  { tipo: 'tipografico', data: 'SÁB 05.09', glifo: '14', titulo: 'Roda de Samba', casa: 'Galpão 7', cor: 'violeta' },
]

const COLUNAS = 8
const POR_COLUNA = 5

export function MuralDeCartazes() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.38]"
    >
      <div className="flex shrink-0 rotate-[-11deg] scale-[1.06] gap-4.5">
        {Array.from({ length: COLUNAS }, (_, coluna) => (
          <div key={coluna} className={cn('flex flex-col gap-4.5', coluna % 2 === 1 && '-mt-37.5')}>
            {Array.from({ length: POR_COLUNA }, (_, linha) => {
              // Salto primo entre colunas: vizinhos nunca repetem o mesmo cartaz.
              const indice = (coluna * 7 + linha * 3) % CARTAZES.length
              const cartaz = CARTAZES[indice]
              return cartaz ? (
                <PecaDoMural key={linha} cartaz={cartaz} semente={`${coluna}-${linha}`} />
              ) : null
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function PecaDoMural({ cartaz, semente }: { cartaz: Cartaz; semente: string }) {
  return (
    <div className="grid h-72.5 w-52.5 shrink-0 overflow-hidden rounded-[18px] border border-white/8">
      <ArteDoCartaz
        cor={cartaz.cor}
        semente={semente}
        variante={cartaz.tipo === 'arte' ? 'focos' : 'tipografico'}
        fundeEm="escuro"
      />
      <span className="relative flex flex-col gap-1.5 px-3.5 pb-4 pt-3.5 [grid-area:1/1]">
        <span className="cartaz cartaz-meta num text-white/85">{cartaz.data}</span>
        {cartaz.tipo === 'arte' ? (
          <span className="cartaz cartaz-grande mt-auto text-[#f6f5fa]">
            {cartaz.serie}
            <span className={cn('block', DESTAQUE_DO_CARTAZ[cartaz.cor])}>{cartaz.edicao}</span>
          </span>
        ) : (
          <>
            <span className={cn('cartaz cartaz-glifo mt-auto', DESTAQUE_DO_CARTAZ[cartaz.cor])}>
              {cartaz.glifo}
            </span>
            <span className="cartaz cartaz-medio text-[#f6f5fa]">{cartaz.titulo}</span>
          </>
        )}
        <span className="cartaz text-2xs font-semibold tracking-[0.12em] text-white/60">{cartaz.casa}</span>
      </span>
    </div>
  )
}
