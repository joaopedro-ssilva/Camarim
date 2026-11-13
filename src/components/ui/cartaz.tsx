import type { CorDeIdentidade } from '@/lib/cores'
import { cn } from '@/lib/ui'

/**
 * A arte de cartaz: a cor de identidade do evento virando imagem.
 *
 * É o que o cartaz mostra quando o evento não tem foto (a foto é opcional,
 * DESAFIOS.md 1.46), e o design resolve isso sem placeholder cinza: dois focos de luz na cor da série, dois brilhos brancos,
 * a retícula de impressão por cima e um degradê que funde a arte no card.
 * Cada evento tem um cartaz diferente, mas a SÉRIE se reconhece pela cor.
 *
 * A arte é escura nos dois temas — é imagem, não interface —, por isso as
 * tintas são hex aqui, e não variáveis do tema.
 */
const TINTA_DA_ARTE: Record<CorDeIdentidade, { foco: string; base: string }> = {
  neutra: { foco: '184,179,206', base: '#262433' },
  violeta: { foco: '139,92,255', base: '#2A1760' },
  lima: { foco: '188,242,63', base: '#25340C' },
  rosa: { foco: '255,77,109', base: '#4A0F1E' },
  ambar: { foco: '245,165,36', base: '#45300A' },
  lilas: { foco: '196,174,255', base: '#2E2452' },
}

/**
 * A segunda linha do título ("Edição 15", "Junho"), que acende na cor da série.
 * Escrita por extenso porque o Tailwind lê o código como texto (ver lib/cores).
 */
export const DESTAQUE_DO_CARTAZ: Record<CorDeIdentidade, string> = {
  neutra: 'text-[var(--id-neutra-cartaz)]',
  violeta: 'text-[var(--id-violeta-cartaz)]',
  lima: 'text-[var(--id-lima-cartaz)]',
  rosa: 'text-[var(--id-rosa-cartaz)]',
  ambar: 'text-[var(--id-ambar-cartaz)]',
  lilas: 'text-[var(--id-lilas-cartaz)]',
}

/**
 * Gerador determinístico a partir de um texto: o mesmo evento desenha sempre o
 * mesmo cartaz, no servidor e no cliente — `Math.random` quebraria a hidratação
 * e trocaria a arte a cada visita.
 */
function sorteador(semente: string) {
  let estado = 0x811c9dc5
  for (let i = 0; i < semente.length; i += 1) {
    estado ^= semente.charCodeAt(i)
    estado = Math.imul(estado, 0x01000193) >>> 0
  }
  return (minimo: number, maximo: number) => {
    // xorshift32: barato e bem espalhado o bastante para posição de luz.
    estado ^= estado << 13
    estado ^= estado >>> 17
    estado ^= estado << 5
    estado >>>= 0
    return Math.round(minimo + (estado / 0xffffffff) * (maximo - minimo))
  }
}

function fundoDaArte(cor: CorDeIdentidade, semente: string, variante: 'focos' | 'tipografico') {
  const { foco, base } = TINTA_DA_ARTE[cor]
  if (variante === 'tipografico') {
    return `radial-gradient(260px 200px at 70% 30%, rgba(${foco},0.45) 0%, rgba(${foco},0) 72%), linear-gradient(170deg, ${base} 0%, #0B0A11 100%)`
  }
  const sortear = sorteador(semente)
  const branco = (tamanho: string, alfa: number, x: number, y: number) =>
    `radial-gradient(${tamanho} at ${x}% ${y}%, rgba(255,255,255,${alfa}) 0%, rgba(255,255,255,0) 70%)`
  const luz = (tamanho: string, alfa: number, x: number, y: number) =>
    `radial-gradient(${tamanho} at ${x}% ${y}%, rgba(${foco},${alfa}) 0%, rgba(${foco},0) 72%)`
  return [
    branco('64px 64px', 0.42, sortear(15, 75), sortear(16, 50)),
    branco('34px 34px', 0.34, sortear(55, 78), sortear(25, 64)),
    luz('190px 160px', 0.95, sortear(38, 72), sortear(50, 80)),
    luz('230px 190px', 0.55, sortear(30, 62), sortear(52, 80)),
    `linear-gradient(165deg, ${base} 0%, #0B0A11 96%)`,
  ].join(', ')
}

/**
 * As três camadas da arte, empilhadas na mesma célula de grid do pai.
 * O pai define o tamanho e põe o conteúdo por cima em `[grid-area:1/1]`.
 *
 * As camadas são `relative` DE PROPÓSITO, e o conteúdo do pai também tem de
 * ser. O filtro do cartaz apagado (e a opacidade da retícula) criam contexto de
 * empilhamento, que o navegador pinta junto dos elementos POSICIONADOS — acima
 * de tudo o que não é. Sem isso, o cartaz cancelado cobria os próprios selos.
 * Com todas as camadas posicionadas, vale a ordem do código.
 */
export function ArteDoCartaz({
  cor,
  semente,
  variante = 'focos',
  apagada = false,
  fundeEm = 'card',
}: {
  cor: CorDeIdentidade
  /** O que torna este cartaz único dentro da série: o id do evento. */
  semente: string
  variante?: 'focos' | 'tipografico'
  /** Evento cancelado: a arte perde a cor, como o número perde. */
  apagada?: boolean
  /** Para onde a arte se funde embaixo: o card sólido ou o escuro do mural. */
  fundeEm?: 'card' | 'escuro'
}) {
  return (
    <>
      <span
        aria-hidden
        className={cn('relative [grid-area:1/1]', apagada && 'brightness-75 grayscale-[0.85]')}
        style={{ background: fundoDaArte(cor, semente, variante) }}
      />
      <span aria-hidden className="reticula relative opacity-70 [grid-area:1/1]" />
      <span
        aria-hidden
        className="relative [grid-area:1/1]"
        style={{
          background:
            fundeEm === 'card'
              ? 'linear-gradient(180deg, rgba(11,10,17,0.30) 0%, rgba(11,10,17,0) 32%, rgba(11,10,17,0) 55%, var(--fundo-elevado) 100%)'
              : 'linear-gradient(180deg, rgba(11,10,17,0.25) 0%, rgba(11,10,17,0) 30%, rgba(11,10,17,0) 50%, rgba(11,10,17,0.85) 100%)',
        }}
      />
    </>
  )
}

/**
 * "Sexta Baile · edição 15" vira as duas linhas do cartaz: a série em branco,
 * a edição acesa na cor. Nome sem " · " fica numa linha só.
 */
export function linhasDoTitulo(nome: string): [string, string | null] {
  const indice = nome.indexOf(' · ')
  if (indice === -1) return [nome, null]
  return [nome.slice(0, indice), nome.slice(indice + 3)]
}
