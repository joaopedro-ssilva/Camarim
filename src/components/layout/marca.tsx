import { NOME_DO_PRODUTO } from '@/lib/marca'
import { cn } from '@/lib/ui'

/**
 * A marca do produto: sinal + logotipo.
 *
 * ## O desenho
 *
 * O sinal é um espelho de camarim — o arco com as lâmpadas em volta e a bancada
 * embaixo. É a imagem que a palavra já carrega, então não precisa ser explicada,
 * e conversa direto com a direção visual ("mesa de luz", seção 8). Genérico no
 * sentido de provisório: o dono do produto troca por uma marca desenhada quando
 * tiver uma, e o resto do sistema não muda de lugar.
 *
 * As lâmpadas são a única parte no acento. Cabem na regra 1 da seção 8 por
 * acidente feliz — o acento significa ESTADO ATIVO, e uma lâmpada acesa é
 * literalmente isso. São quatro pontos de 2,5px: não movem o orçamento de 10%
 * de acento na tela.
 *
 * ## Por que não entrou uma segunda fonte
 *
 * "Fonte estilosa" foi o pedido, e a resposta honesta é que o logotipo já usa
 * uma: o Archivo é variável e o projeto carrega o eixo de LARGURA (`wdth`, de 62
 * a 125). Em 125 com peso 700 ele é uma expandida de verdade, um desenho que não
 * aparece em nenhum outro lugar do sistema — a cifra dominante chega só a 112.
 * Ou seja: o logotipo tem tratamento exclusivo sem um byte a mais de download e
 * sem quebrar a regra de uma família só (seção 8).
 *
 * Se um dia a decisão for outra, o lugar de mudar é aqui — uma linha de
 * `font-variation-settings` vira uma `className` de outra fonte.
 */
export function Marca({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <SinalDaMarca className="size-6 shrink-0" />
      <span
        className="text-md font-bold leading-none text-tinta"
        style={{ fontVariationSettings: "'wdth' 125" }}
      >
        {NOME_DO_PRODUTO}
      </span>
    </span>
  )
}

/**
 * Só o sinal, sem o nome. Para onde o nome não cabe — cabeçalho de celular,
 * favicon futuro, assinatura de e-mail.
 */
export function SinalDaMarca({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className={className}
      /* Traço em unidades do viewBox: escala junto com o tamanho, então o sinal
         não engrossa quando renderizado maior. */
      strokeWidth={1.6}
      strokeLinecap="round"
    >
      {/*
        O espelho, fechado.

        A primeira versão era um arco aberto apoiado numa linha de bancada. Em
        24px aquilo não lia como espelho: lia como SINO — o arco virava a campânula
        e a bancada, o pé. Sino é ícone de notificação, e um alarme permanente no
        topo da barra lateral é o oposto do que uma marca deve dizer. Por isso
        aqui não há linha embaixo e a forma é fechada.
      */}
      <rect x="7.5" y="3.5" width="9" height="17" rx="3" stroke="currentColor" />
      {/*
        Seis lâmpadas, três de cada lado, encostadas na moldura.

        Duas por lado com folga davam CÁPSULA de remédio: as pontas totalmente
        redondas faziam a moldura virar comprimido e os quatro pontos soltos não
        liam como luz. Raio menor devolve o retângulo, e três pontos alinhados
        e próximos lêem como fileira de lâmpadas — que é o que um espelho de
        camarim tem.
      */}
      <circle cx="4.3" cy="6.8" r="1.25" fill="var(--acento)" />
      <circle cx="4.3" cy="12" r="1.25" fill="var(--acento)" />
      <circle cx="4.3" cy="17.2" r="1.25" fill="var(--acento)" />
      <circle cx="19.7" cy="6.8" r="1.25" fill="var(--acento)" />
      <circle cx="19.7" cy="12" r="1.25" fill="var(--acento)" />
      <circle cx="19.7" cy="17.2" r="1.25" fill="var(--acento)" />
    </svg>
  )
}
