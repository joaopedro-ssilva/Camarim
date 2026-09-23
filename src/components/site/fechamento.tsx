import Link from 'next/link'
import { Marca } from '@/components/layout/marca'
import { IconeChevronBaixo, IconeConfere } from '@/components/ui/icones'
import type { CorDeIdentidade } from '@/lib/cores'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { Acende, CartazPequeno, Chamada, CONTEINER_DO_SITE, Sobrancelha } from './basicos'
import { SECOES_DO_SITE } from './heroi'

/**
 * O preço da beta. É TEXTO: não há cobrança no sistema (fora do escopo, ver
 * DESAFIOS.md 2.10) — os primeiros clientes pagam por Pix e são ativados à mão.
 */
const PRECO_DA_BETA = 120

const INCLUSO = [
  'Festas com custos, receitas e imposto',
  'Contas a pagar com vencimento e comprovante',
  'Apuração: orçado × apurado',
  'Ponto de equilíbrio em pagantes',
  'Comparativo entre festas',
  'Visão mensal com custos fixos',
  'Vendas externas e cronograma de divulgação',
  'Pessoas, locais, categorias e canais',
  'Membros da equipe e exportação em CSV',
]

export function Preco() {
  return (
    <section
      id="preco"
      className={`${CONTEINER_DO_SITE} grid scroll-mt-6 items-center gap-12 pt-28 sm:pt-35 lg:grid-cols-[minmax(0,1fr)_32.5rem] lg:gap-18`}
    >
      <div className="flex flex-col gap-6">
        <Sobrancelha>Preço de beta</Sobrancelha>
        <h2 className="site-titulo max-w-155 text-tinta-forte">
          Tudo liberado. <Acende>R$ {PRECO_DA_BETA} por mês.</Acende>
        </h2>
        <p className="max-w-135 text-pretty text-lg leading-relaxed text-tinta2">
          O {NOME_DO_PRODUTO} já funciona de ponta a ponta: orçamento, contas, apuração, comparativo e
          equipe. Quem entra agora usa tudo pelo preço de beta.
        </p>
        <p className="site-citacao mt-2 max-w-130 text-tinta">
          Menos do que custa uma fórmula errada numa noite de casa cheia.
        </p>
      </div>

      {/* Moldura de 1,5px com um gradiente cônico girando por trás. */}
      <div className="relative overflow-hidden rounded-[30px] p-[1.5px] shadow-[0_60px_120px_-40px_rgba(110,58,232,0.55),0_0_60px_-20px_rgba(188,242,63,0.25)]">
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 -ml-125 -mt-125 size-250 animate-[site-girar_9s_linear_infinite] bg-[conic-gradient(from_0deg,#bcf23f_0deg,#8b5cff_90deg,#ff4d6d_150deg,#bcf23f_220deg,#8b5cff_300deg,#bcf23f_360deg)]"
        />
        <div className="relative grid overflow-hidden rounded-[28.5px] bg-[linear-gradient(180deg,#17161f_0%,#0c0b12_100%)]">
          <span
            aria-hidden
            className="w-[28%] animate-[site-reflexo_7s_ease-in-out_infinite] bg-[linear-gradient(90deg,rgba(255,255,255,0)_0%,rgba(255,255,255,0.07)_50%,rgba(255,255,255,0)_100%)] [grid-area:1/1]"
          />
          <div className="relative flex flex-col gap-5 px-6 pb-8 pt-9 [grid-area:1/1] sm:px-9.5">
            <span className="flex items-center justify-between">
              <span className="rounded-full border border-acento/45 bg-acento-suave px-3 py-1.25 text-xs font-bold tracking-[0.14em] text-acento">
                BETA
              </span>
              <span className="text-xs text-tinta3">preço de beta</span>
            </span>
            <span className="flex items-start gap-2">
              <span className="mt-3.5 text-2xl font-semibold text-tinta2">R$</span>
              <span className="site-preco num text-tinta-forte">{PRECO_DA_BETA}</span>
              <span className="mb-2 self-end text-lg text-tinta2">/mês</span>
            </span>
            <span className="-mt-2 text-base text-tinta3">enquanto durar a beta · cobrança mensal</span>
            <span className="h-px bg-white/8" />
            <ul className="flex flex-col gap-2.75">
              {INCLUSO.map((item) => (
                <li key={item} className="flex items-start gap-2.75 text-md leading-snug text-tinta">
                  <span className="mt-px grid size-5 shrink-0 place-items-center rounded-full bg-acento-suave text-acento">
                    <IconeConfere className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <Chamada href="/cadastrar" className="w-full">
              Entrar na beta
            </Chamada>
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * As perguntas. `resposta: null` NÃO aparece na página: é pergunta cuja
 * resposta depende de decisão comercial que ainda não foi tomada, e resposta
 * inventada numa página pública vira promessa.
 */
const PERGUNTAS: Array<{ pergunta: string; resposta: string | null }> = [
  {
    pergunta: 'Preciso entender de finanças?',
    resposta: `Não. Se você sabe quanto custou o DJ e quanto entrou na porta, já sabe usar. O ${NOME_DO_PRODUTO} faz as contas — imposto, margem, ponto de equilíbrio — e mostra de onde cada número veio.`,
  },
  {
    pergunta: 'Minha equipe pode usar junto?',
    resposta:
      'Pode. Você convida sócios e equipe por e-mail, cada um com o próprio acesso. Acabou a planilha circulando no WhatsApp.',
  },
  {
    pergunta: 'E festa que vira a madrugada?',
    resposta:
      'Conta no dia em que começou. Uma festa de sábado 23h a domingo 6h é uma festa de sábado — no Início, no Mensal e no Comparativo.',
  },
  {
    pergunta: 'Dá para trazer o que está na minha planilha?',
    // DESAFIOS.md 2.11: não há importador, e o roteiro de migração é este.
    resposta:
      'Ainda não há importação automática — planilha de produtora não tem formato padrão. O caminho é cadastrar categorias e pessoas, lançar a festa mais antiga e, dali em diante, duplicar a anterior. Para levar dados para fora, cada evento exporta em CSV.',
  },
  {
    pergunta: 'O que acontece quando a beta acabar?',
    // Pendente de decisão do dono do produto (preço e condições depois da beta).
    resposta: null,
  },
]

export function Perguntas() {
  return (
    <section
      id="perguntas"
      className={`${CONTEINER_DO_SITE} grid scroll-mt-6 items-start gap-10 pt-28 sm:pt-35 lg:grid-cols-[26.25rem_minmax(0,1fr)] lg:gap-18`}
    >
      <div className="flex flex-col gap-5.5">
        <Sobrancelha>Perguntas</Sobrancelha>
        <h2 className="site-titulo max-w-105 text-tinta-forte">
          De quem ainda <Acende>está na planilha.</Acende>
        </h2>
      </div>

      <div className="flex flex-col gap-3">
        {PERGUNTAS.filter((item) => item.resposta !== null).map((item, indice) => (
          <details
            key={item.pergunta}
            open={indice === 0}
            className="group overflow-hidden rounded-[18px] border border-[#1d1b28] bg-[#0c0b12] open:border-acento/35"
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5.5 text-lg font-semibold text-tinta-forte [&::-webkit-details-marker]:hidden">
              {item.pergunta}
              <span className="grid size-7.5 shrink-0 place-items-center rounded-full bg-white/5 text-tinta3 transition-transform duration-[var(--dur-2)] group-open:rotate-180 group-open:text-acento">
                <IconeChevronBaixo className="size-4" />
              </span>
            </summary>
            <p className="max-w-160 px-6 pb-6 text-md leading-relaxed text-tinta2">{item.resposta}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

type Peca = { cor: CorDeIdentidade; data: string; serie: string; edicao: string }

const MURAL: Peca[] = [
  { cor: 'ambar', data: 'SÁB 26.09', serie: 'Pagode da', edicao: 'Praia' },
  { cor: 'violeta', data: 'SÁB 29.08', serie: 'Festival', edicao: 'de Rap' },
  { cor: 'rosa', data: 'SÁB 03.10', serie: 'Baile da', edicao: 'Orla' },
  { cor: 'violeta', data: 'SÁB 19.09', serie: 'Noite do', edicao: 'Charme' },
  { cor: 'lima', data: 'SÁB 05.09', serie: 'Roda de', edicao: 'Samba' },
  { cor: 'violeta', data: 'SÁB 22.08', serie: 'Sunset', edicao: 'Eletrônico' },
  { cor: 'lima', data: 'QUA 09.09', serie: 'Quarta', edicao: 'Universitária' },
  { cor: 'rosa', data: 'TER 14.07', serie: 'Aniversário', edicao: 'da Casa' },
]

/** O último convite, sobre um mural de cartazes que desliza devagar. */
export function Fechamento() {
  return (
    <section className="relative isolate mt-28 grid min-h-130 overflow-hidden border-t border-realce sm:mt-35">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center overflow-hidden opacity-[0.32]">
        <div className="flex shrink-0 animate-[site-deriva_38s_linear_infinite_alternate] gap-4.5">
          {Array.from({ length: 7 }, (_, coluna) => (
            <div key={coluna} className="flex flex-col gap-4.5">
              {Array.from({ length: 4 }, (_, linha) => {
                const peca = MURAL[(coluna * 3 + linha) % MURAL.length]
                return peca ? (
                  <CartazPequeno key={linha} {...peca} semente={`fim-${coluna}-${linha}`} className="h-67.5 w-50" />
                ) : null
              })}
            </div>
          ))}
        </div>
      </div>
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(800px_500px_at_50%_50%,rgba(110,58,232,0.28)_0%,rgba(110,58,232,0)_70%),linear-gradient(180deg,#07060b_0%,rgba(7,6,11,0.55)_30%,rgba(7,6,11,0.55)_70%,#07060b_100%)]"
      />
      <div className={`${CONTEINER_DO_SITE} flex flex-col items-center justify-center gap-7 py-22.5 text-center`}>
        <h2 className="site-titulo-fim max-w-275 text-tinta-forte">
          Feche a planilha. <Acende>Abra o {NOME_DO_PRODUTO}.</Acende>
        </h2>
        <p className="max-w-140 text-pretty text-lg leading-relaxed text-tinta2">
          R$ {PRECO_DA_BETA} por mês durante a beta. A sua próxima festa já pode começar aqui.
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-3.5">
          <Chamada href="/cadastrar">Entrar na beta</Chamada>
          <Chamada href="/entrar" variante="vidro">
            Já tenho conta
          </Chamada>
        </div>
      </div>
    </section>
  )
}

export function RodapeDoSite({ ano }: { ano: string }) {
  return (
    <footer className="border-t border-realce bg-[#07060b]">
      <div className={`${CONTEINER_DO_SITE} flex flex-col items-start justify-between gap-6 pb-10 pt-8.5 lg:flex-row lg:items-center lg:gap-8`}>
        <span className="flex flex-wrap items-center gap-4.5">
          <Marca />
          <span className="text-sm text-tinta3">Feito para quem faz a noite acontecer.</span>
        </span>
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6.5 gap-y-2">
          {SECOES_DO_SITE.filter((secao) => secao.id !== 'comparacao').map((secao) => (
            <a key={secao.id} href={`#${secao.id}`} className="text-sm text-tinta2 hover:text-tinta-forte">
              {secao.rotulo}
            </a>
          ))}
          <Link href="/entrar" className="text-sm text-tinta2 hover:text-tinta-forte">
            Entrar
          </Link>
        </nav>
        <span className="flex items-center gap-3.5 text-xs text-tinta3">
          © {ano} {NOME_DO_PRODUTO}
          <Link href="/termos" className="text-tinta2 hover:text-tinta-forte">
            Termos
          </Link>
          <Link href="/privacidade" className="text-tinta2 hover:text-tinta-forte">
            Privacidade
          </Link>
        </span>
      </div>
    </footer>
  )
}
