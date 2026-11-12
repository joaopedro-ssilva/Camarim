import Link from 'next/link'
import { Marca } from '@/components/layout/marca'
import { IconeMais } from '@/components/ui/icones'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { Acende, CartazPequeno, Chamada, CONTEINER_DO_SITE, Sobrancelha } from './basicos'
import { SECOES_DO_SITE } from './heroi'

/*
 * PREÇO: a landing não fala de preço por enquanto, por decisão do dono do
 * produto (2026-11-11). Não há cobrança no sistema (fora do escopo, DESAFIOS.md
 * 2.10); quando o preço voltar, ele entra aqui e na pergunta de baixo — e em
 * nenhum lugar mais da página.
 */

/**
 * As perguntas. `resposta: null` NÃO aparece na página: é pergunta cuja
 * resposta depende de decisão comercial que ainda não foi tomada, e resposta
 * inventada numa página pública vira promessa.
 */
const PERGUNTAS: Array<{ pergunta: string; resposta: string | null }> = [
  {
    pergunta: 'Preciso entender de finanças?',
    resposta: `Não. Se você sabe quanto custou o DJ e quanto entrou na porta, já sabe usar. O ${NOME_DO_PRODUTO} faz as contas — resultado, margem, ponto de equilíbrio — e mostra de onde cada número veio.`,
  },
  {
    pergunta: 'Preciso instalar alguma coisa?',
    resposta:
      'Não. Funciona no navegador, no computador e no celular. No celular, a grade de custos vira uma lista de cartões fácil de editar com o dedo.',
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
      'Ainda não há importação automática — planilha de produtora não tem formato padrão. O caminho é cadastrar categorias e pessoas, lançar a festa mais recente e, dali em diante, duplicar a anterior. Para levar dados para fora, cada evento exporta em CSV.',
  },
  {
    pergunta: 'Quanto custa?',
    // Pendente de decisão do dono do produto. Sem resposta, a pergunta some.
    resposta: null,
  },
]

/** As perguntas, na folha clara: título à esquerda, sanfona à direita. */
export function Perguntas() {
  return (
    <section
      id="perguntas"
      className={`${CONTEINER_DO_SITE} grid scroll-mt-24 items-start gap-10 py-24 sm:py-32 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-20`}
    >
      <div className="flex flex-col gap-5 lg:sticky lg:top-28">
        <Sobrancelha>Perguntas</Sobrancelha>
        <h2 className="site-titulo text-tinta-forte">
          Pergunta?
          <br />
          <Acende>A gente responde.</Acende>
        </h2>
      </div>

      <div className="flex flex-col">
        {PERGUNTAS.filter((item) => item.resposta !== null).map((item, indice) => (
          <details key={item.pergunta} open={indice === 0} className="group border-b border-linha-forte">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-xl font-semibold tracking-[-0.01em] text-tinta-forte [&::-webkit-details-marker]:hidden">
              {item.pergunta}
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-linha-forte text-tinta2 transition-[transform,background-color] duration-[var(--dur-2)] group-open:rotate-45 group-open:border-transparent group-open:bg-acento group-open:text-sobre-acento">
                <IconeMais className="size-4" />
              </span>
            </summary>
            <p className="max-w-160 pb-7 text-md leading-relaxed text-tinta2">{item.resposta}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

/**
 * O último convite, ainda na folha clara, num banho de lima: a frase à
 * esquerda e três cartazes em leque à direita — os mesmos do hero, para a
 * página terminar onde começou.
 */
export function Fechamento() {
  return (
    <section className={`${CONTEINER_DO_SITE} pb-24 sm:pb-32`}>
      <div className="relative isolate grid items-center gap-10 overflow-hidden rounded-[36px] bg-[radial-gradient(700px_460px_at_85%_30%,rgba(188,242,63,0.85)_0%,rgba(188,242,63,0.35)_45%,rgba(188,242,63,0)_80%),linear-gradient(160deg,#f7fbe8_0%,#e9f6c4_100%)] px-6 py-14 sm:px-12 sm:py-16 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:px-16">
        <div className="flex flex-col items-start gap-6">
          <h2 className="site-titulo text-[#07060b]">
            Sua próxima festa já pode <em className="italic">nascer aqui.</em>
          </h2>
          <p className="max-w-115 text-pretty text-lg leading-relaxed text-[#07060b]/70">
            Crie a conta, lance a próxima festa e veja o resultado dela antes de abrir a porta.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/cadastrar"
              className="inline-flex h-14.5 items-center gap-2.5 whitespace-nowrap rounded-[16px] bg-[#07060b] px-7 text-md font-semibold text-[#f6f5fa] shadow-[0_18px_40px_-18px_rgba(7,6,11,0.8)] transition-transform duration-[var(--dur-1)] hover:-translate-y-px active:translate-y-px"
            >
              Começar agora
              <span aria-hidden>→</span>
            </Link>
            <Chamada href="/entrar" variante="vidro">
              Já tenho conta
            </Chamada>
          </div>
        </div>

        <div aria-hidden className="hidden h-80 items-center justify-center sm:flex">
          <span className="-mr-14 mt-8 -rotate-10">
            <CartazPequeno cor="ambar" data="SEX 14.11" serie="Sexta" edicao="Baile" semente="fim-1" className="h-56 w-42 animate-[site-flutuar_7s_ease-in-out_-1s_infinite]" />
          </span>
          <span className="relative z-10">
            <CartazPequeno cor="violeta" data="SÁB 15.11" serie="Noite do" edicao="Charme" semente="fim-2" className="h-66 w-50 animate-[site-flutuar_7s_ease-in-out_-3s_infinite]" />
          </span>
          <span className="-ml-14 mt-8 rotate-10">
            <CartazPequeno cor="rosa" data="SÁB 22.11" serie="Baile da" edicao="Orla" semente="fim-3" className="h-56 w-42 animate-[site-flutuar_7s_ease-in-out_-5s_infinite]" />
          </span>
        </div>
      </div>
    </section>
  )
}

export function RodapeDoSite({ ano }: { ano: string }) {
  return (
    <footer className="bg-[#07060b]">
      <div className={`${CONTEINER_DO_SITE} flex flex-col gap-10 pb-10 pt-16`}>
        <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-start">
          <span className="flex flex-col gap-4">
            <Marca tamanho="grande" />
            <span className="max-w-80 text-base text-tinta3">
              Gestão financeira para quem produz festa, show e festival.
            </span>
          </span>
          <nav aria-label="Rodapé" className="grid grid-cols-2 gap-x-14 gap-y-3 sm:flex sm:gap-x-10">
            {SECOES_DO_SITE.map((secao) => (
              <a key={secao.id} href={`#${secao.id}`} className="text-base text-tinta2 hover:text-tinta-forte">
                {secao.rotulo}
              </a>
            ))}
            <Link href="/entrar" className="text-base text-tinta2 hover:text-tinta-forte">
              Entrar
            </Link>
            <Link href="/cadastrar" className="text-base font-semibold text-acento hover:brightness-110">
              Criar conta
            </Link>
          </nav>
        </div>
        <span className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/8 pt-6 text-xs text-tinta3">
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
