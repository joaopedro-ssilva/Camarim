import { Acende, CONTEINER_DO_SITE, Sobrancelha } from './basicos'

/**
 * As três consequências, na ordem em que acontecem: o número se perde, não
 * vira estudo, e a decisão seguinte sai no chute. É o mesmo enquadramento do
 * pitch — o problema é dado que não conversa, não a planilha em si.
 */
const CONSEQUENCIAS = [
  {
    titulo: 'Cada festa acaba num arquivo.',
    texto: 'Os números da edição passada ficam numa planilha que ninguém abre de novo.',
  },
  {
    titulo: 'O que aconteceu não vira estudo.',
    texto: 'Qual festa deu lucro, qual atração encheu a casa, quanto o bar rendeu — fica na memória.',
  },
  {
    titulo: 'A próxima decisão sai no chute.',
    texto: 'Cachê, preço do ingresso e lotação se decidem sem olhar para o que já deu certo.',
  },
] as const

/**
 * "O problema", numa tela só: a frase à esquerda, as três consequências à
 * direita, cada uma com um número grande. Antes eram seis cartões imitando
 * planilha — bonitos, mas a seção pedia três rolagens para dizer uma coisa.
 */
export function Problema() {
  return (
    <section id="problema" className="relative isolate scroll-mt-24 bg-[#07060b] py-24 sm:py-32">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(700px_420px_at_12%_30%,rgba(255,77,109,0.10)_0%,rgba(255,77,109,0)_70%)]"
      />
      <div
        className={`${CONTEINER_DO_SITE} grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-20`}
      >
        <div className="flex flex-col gap-6 lg:sticky lg:top-28">
          <Sobrancelha tom="rosa">O problema</Sobrancelha>
          <h2 className="site-titulo text-tinta-forte">
            O problema não é a planilha. <Acende tom="rosa">É dado que não conversa.</Acende>
          </h2>
          <p className="max-w-120 text-pretty text-lg leading-relaxed text-tinta2">
            Quem produz evento ou vive em planilhas soltas, uma por festa, ou desistiu delas e anota
            tudo de cabeça. Nos dois casos, o mesmo acontece:
          </p>
        </div>

        <ol className="flex flex-col">
          {CONSEQUENCIAS.map((item, indice) => (
            <li
              key={item.titulo}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-5 border-t border-white/8 py-8 first:border-t-0 first:pt-0 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-7"
            >
              <span className="site-numero-medio num text-critico/80">0{indice + 1}</span>
              <span className="flex flex-col gap-2 pt-1">
                <span className="text-xl font-semibold tracking-[-0.01em] text-tinta-forte">{item.titulo}</span>
                <span className="text-pretty text-md leading-relaxed text-tinta3">{item.texto}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
