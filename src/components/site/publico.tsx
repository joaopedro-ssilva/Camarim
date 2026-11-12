import Link from 'next/link'
import {
  IconeCadeado,
  IconeMoeda,
  IconePessoas,
  IconeRelogio,
  IconeSetaDireita,
} from '@/components/ui/icones'
import type { CorDeIdentidade } from '@/lib/cores'
import { Acende, CartazPequeno, CONTEINER_DO_SITE, Sobrancelha } from './basicos'

type Perfil = {
  titulo: string
  texto: string
  cartaz: { cor: CorDeIdentidade; data: string; serie: string; edicao: string }
}

/**
 * Os quatro perfis de quem produz. Cada texto aponta um recurso que EXISTE e
 * que resolve o jeito daquele perfil trabalhar — não é segmentação de mercado,
 * é "você vai se reconhecer em um destes".
 */
const PERFIS: Perfil[] = [
  {
    titulo: 'Casa noturna',
    texto: 'Festa toda semana. A edição nova nasce da anterior, e o mês fecha com os custos fixos da casa.',
    cartaz: { cor: 'violeta', data: 'TODA SEXTA', serie: 'Sexta', edicao: 'Baile' },
  },
  {
    titulo: 'Produtor independente',
    texto: 'Uma festa por mês, sem planilha nenhuma. Desligue o que não usa e fique com o essencial.',
    cartaz: { cor: 'lima', data: 'SÁB 06.12', serie: 'Roda de', edicao: 'Samba' },
  },
  {
    titulo: 'Produtora com sócios',
    texto: 'Cada sócio com o próprio acesso, e o resumo da festa em uma página para mandar no fim da noite.',
    cartaz: { cor: 'rosa', data: 'SÁB 13.12', serie: 'Baile da', edicao: 'Orla' },
  },
  {
    titulo: 'Festival',
    texto: 'Muitos fornecedores, muitos vencimentos. A fila de contas mostra o que vence primeiro.',
    cartaz: { cor: 'ambar', data: '20 E 21.12', serie: 'Festival', edicao: 'de Verão' },
  },
]

/** "Para quem": quatro cartazes, um por perfil, e o convite redondo no fim da fileira. */
export function ParaQuem() {
  return (
    <section id="para-quem" className="relative isolate scroll-mt-24 bg-[#07060b] py-24 sm:py-32">
      <div className={`${CONTEINER_DO_SITE} flex flex-col gap-12`}>
        <div className="flex flex-col gap-5">
          <Sobrancelha>Para quem</Sobrancelha>
          <h2 className="site-titulo max-w-215 text-tinta-forte">
            Feito para quem <Acende>faz a noite acontecer.</Acende>
          </h2>
        </div>

        <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_13.5rem]">
          {PERFIS.map((perfil, indice) => (
            <article
              key={perfil.titulo}
              className="flex flex-col overflow-hidden rounded-[24px] border border-white/8 bg-[#0c0b12]"
            >
              <CartazPequeno
                {...perfil.cartaz}
                semente={`para-quem-${indice}`}
                semMoldura
                className="h-44 w-full"
              />
              <span className="flex flex-col gap-2 px-5 pb-6 pt-5">
                <h3 className="text-lg font-semibold tracking-[-0.01em] text-tinta-forte">{perfil.titulo}</h3>
                <p className="text-pretty text-base leading-relaxed text-tinta3">{perfil.texto}</p>
              </span>
            </article>
          ))}

          {/* O convite redondo: o único círculo da página, por isso chama o olho. */}
          <Link
            href="/cadastrar"
            className="group grid aspect-square w-full max-w-60 place-self-center place-items-center rounded-full bg-[radial-gradient(circle_at_30%_25%,#ecffa8_0%,#bcf23f_45%,#94cf1f_100%)] p-6 text-center text-sobre-acento shadow-[0_30px_80px_-24px_rgba(188,242,63,0.65)] transition-transform duration-[var(--dur-2)] hover:scale-[1.04] sm:col-span-2 lg:col-span-1 lg:max-w-none"
          >
            <span className="flex flex-col items-center gap-2">
              <span className="font-serif text-3xl leading-[1.05] tracking-[-0.01em]">
                Criar minha
                <br />
                conta
              </span>
              <IconeSetaDireita className="size-6 transition-transform duration-[var(--dur-2)] group-hover:translate-x-1" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  )
}

/**
 * "Seus números, só seus": as garantias, cada uma verdadeira e verificável no
 * código — isolamento por produtora com trava no banco (RLS, CLAUDE.md seção
 * 5), dinheiro em centavos inteiros, a festa da madrugada no dia em que
 * começou. Nenhuma promessa que o sistema não cumpre hoje.
 */
const GARANTIAS: Array<{ titulo: string; texto: string; Icone: typeof IconeCadeado }> = [
  {
    titulo: 'Cada produtora isolada',
    texto: 'Seus dados ficam separados dos de qualquer outra conta, com trava no próprio banco de dados.',
    Icone: IconeCadeado,
  },
  {
    titulo: 'Equipe sem senha compartilhada',
    texto: 'Convide sócios e equipe por e-mail. Cada um entra com o próprio acesso.',
    Icone: IconePessoas,
  },
  {
    titulo: 'Conta que fecha no centavo',
    texto: 'Todo valor é guardado em centavos inteiros. O total bate com a soma das linhas, sempre.',
    Icone: IconeMoeda,
  },
  {
    titulo: 'A madrugada no dia certo',
    texto: 'A festa de sábado que acaba domingo de manhã conta no sábado, no fuso da sua cidade.',
    Icone: IconeRelogio,
  },
]

export function Confianca() {
  return (
    <section className="relative isolate overflow-hidden bg-[#07060b] pb-24 sm:pb-32">
      {/* A aurora lima: o único fundo de luz desta metade da página. */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[44rem] bg-[radial-gradient(48%_50%_at_50%_42%,rgba(188,242,63,0.22)_0%,rgba(188,242,63,0.07)_50%,rgba(188,242,63,0)_80%)]"
      />
      <div className={`${CONTEINER_DO_SITE} flex flex-col gap-12 border-t border-white/8 pt-24 sm:pt-28`}>
        <div className="flex flex-col items-center gap-5 text-center">
          <Sobrancelha>Segurança</Sobrancelha>
          <h2 className="site-titulo max-w-190 text-tinta-forte">
            Seus números, <Acende>só seus.</Acende>
          </h2>
          <p className="max-w-140 text-pretty text-lg leading-relaxed text-tinta2">
            O caixa de uma produtora é assunto dela. O sistema foi construído em volta disso.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GARANTIAS.map(({ titulo, texto, Icone }) => (
            <li key={titulo} className="vidro flex flex-col gap-4 rounded-[22px] p-6">
              <span className="grid size-11 place-items-center rounded-[14px] border border-acento-borda bg-acento-suave text-acento">
                <Icone className="size-5" />
              </span>
              <span className="flex flex-col gap-1.5">
                <h3 className="text-lg font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h3>
                <p className="text-pretty text-base leading-relaxed text-tinta3">{texto}</p>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
