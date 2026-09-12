import { CLASSES_DA_COR, corDeIdentidade } from '@/lib/cores'
import { cn } from '@/lib/ui'

/**
 * Identidade visual de evento e categoria: emblema com iniciais e ponto de cor.
 *
 * Resolve um problema concreto da lista de eventos: vinte linhas com nomes
 * parecidos ("Sexta Baile · edição 12, 13, 14…") são indistinguíveis de relance.
 * Um quadrado colorido com as iniciais dá âncora visual para o olho voltar ao
 * mesmo lugar sem ler — que é como se usa uma lista que se abre todo dia.
 *
 * Não há upload de imagem no MVP (está fora do escopo da seção 2), e isso aqui
 * não é um substituto temporário: iniciais em bloco de cor são o que um sistema
 * denso deve usar de qualquer jeito. Logo de produtora num grid de 24px vira
 * borrão; duas letras, não.
 */

/**
 * Iniciais de um nome de evento.
 *
 * Diferente de `iniciais()` de lib/ui, que pega a primeira e a ÚLTIMA palavra —
 * em "Sexta Baile · edição 15" isso daria "S1", que não identifica nada. Aqui
 * as palavras que são só número ou pontuação são descartadas antes, porque num
 * produto de festa recorrente o número da edição é justamente o que MUDA; o que
 * identifica a série é o nome.
 */
export function iniciaisDoEvento(nome: string): string {
  const palavras = nome
    .trim()
    .split(/\s+/)
    .map((palavra) => palavra.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((palavra) => palavra.length > 0 && !/^\d+$/.test(palavra))

  if (palavras.length === 0) return '?'
  if (palavras.length === 1) return palavras[0]!.slice(0, 2).toUpperCase()
  return `${palavras[0]![0]}${palavras[1]![0]}`.toUpperCase()
}

const TAMANHOS = {
  pequeno: 'size-6 text-2xs rounded-[var(--raio-pequeno)]',
  normal: 'size-8 text-xs rounded-[var(--raio)]',
  grande: 'size-10 text-sm rounded-[var(--raio)]',
} as const

/**
 * Emblema do evento: iniciais num quadrado da cor de identidade.
 *
 * `aria-hidden` de propósito — o nome do evento está sempre ao lado, e um leitor
 * de tela anunciando "SB" antes dele só atrapalha. O emblema é atalho para o
 * olho, não informação nova.
 */
export function EmblemaDeEvento({
  nome,
  cor,
  tamanho = 'normal',
  className,
}: {
  nome: string
  cor: string | null | undefined
  tamanho?: keyof typeof TAMANHOS
  className?: string
}) {
  const escolhida = corDeIdentidade(cor, nome)
  return (
    <span
      aria-hidden
      title={nome}
      className={cn(
        'grid shrink-0 place-items-center font-semibold ring-1 ring-inset',
        TAMANHOS[tamanho],
        CLASSES_DA_COR[escolhida].emblema,
        className,
      )}
    >
      {iniciaisDoEvento(nome)}
    </span>
  )
}

/**
 * Ponto de cor de uma categoria.
 *
 * Em lista densa, um ponto colorido antes do nome deixa o olho agrupar por
 * categoria sem ler palavra por palavra — é a mesma razão pela qual a etiqueta
 * de status tem ponto. Fica pequeno de propósito: categoria é classificação, e
 * classificação não deve gritar mais alto que o valor da linha.
 */
export function PontoDeCategoria({
  nome,
  cor,
  className,
}: {
  nome: string
  cor: string | null | undefined
  className?: string
}) {
  const escolhida = corDeIdentidade(cor, nome)
  return (
    <span
      aria-hidden
      className={cn(
        'inline-block size-2 shrink-0 rounded-full',
        CLASSES_DA_COR[escolhida].ponto,
        className,
      )}
    />
  )
}

/**
 * Régua vertical fina na cor da identidade — para a borda esquerda de uma
 * linha de tabela ou de um cartão. Marca o pertencimento sem ocupar coluna.
 */
export function ReguaDeCor({
  nome,
  cor,
  className,
}: {
  nome: string
  cor: string | null | undefined
  className?: string
}) {
  const escolhida = corDeIdentidade(cor, nome)
  return (
    <span
      aria-hidden
      className={cn('block w-[3px] shrink-0 rounded-full', CLASSES_DA_COR[escolhida].regua, className)}
    />
  )
}
