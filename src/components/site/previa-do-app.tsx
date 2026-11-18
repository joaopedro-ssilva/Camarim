import { Marca } from '@/components/layout/marca'
import {
  IconeCalendario,
  IconeCasa,
  IconeComparativo,
  IconeConfere,
  IconeLocal,
  IconeMensal,
  IconePessoas,
} from '@/components/ui/icones'
import { cn } from '@/lib/ui'
import { CartazPequeno } from './basicos'

/**
 * A prévia do app no hero: o Início inclinado em perspectiva, com quatro peças
 * flutuando em volta (resultado do mês, pagamento registrado, ponto de
 * equilíbrio e o cartaz de hoje).
 *
 * É um DESENHO do app, não o app: números fixos e inventados, `aria-hidden`
 * no conjunto. Montada no tamanho do sistema e reduzida por `scale`, para usar
 * a escala tipográfica de sempre em vez de tamanhos soltos de 9 e 10px.
 *
 * O palco tem 1200×500, como no desenho. Abaixo de 1280px ele encolhe inteiro
 * por degraus de breakpoint — e a altura do contêiner acompanha o degrau, senão
 * o palco reduzido deixaria um vão do tamanho original embaixo dele.
 */
export function PreviaDoApp() {
  return (
    <div
      aria-hidden
      className="mx-auto mt-14 h-37 w-full ao-entrar animate-[site-subir_1.2s_cubic-bezier(.2,.8,.2,1)_0.7s_both] overflow-hidden sm:h-59 md:h-72.5 lg:h-100 xl:h-125 xl:overflow-visible"
    >
      <div className="relative left-1/2 grid h-125 w-300 origin-top -translate-x-1/2 scale-[0.29] sm:scale-[0.47] md:scale-[0.58] lg:scale-[0.8] xl:scale-100">
        {/* O Início, inclinado. A máscara apaga a borda de baixo no fundo. */}
        <div className="justify-self-center [grid-area:1/1] [mask-image:linear-gradient(180deg,#000_58%,transparent_100%)] [perspective:2200px]">
          <div className="origin-top [transform:rotateX(16deg)]">
            <div className="h-117.5 w-265 overflow-hidden rounded-[22px] border border-white/12 bg-[#0e0d14] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_80px_140px_-50px_rgba(0,0,0,0.95)]">
              {/* Montado a 1/0,86 e reduzido: o sistema em miniatura, com a escala dele. */}
              <div className="flex h-136.5 w-308 origin-top-left scale-[0.86]">
                <BarraLateral />
                <Inicio />
              </div>
            </div>
          </div>
        </div>

        <PecaFlutuante className="mt-6.5 w-64 animate-[site-flutuar_6s_ease-in-out_infinite] self-start justify-self-start">
          <span className="rotulo !text-tinta2">Resultado do mês</span>
          <span className="cifra num text-2xl text-[var(--valor-apurado)]">R$ 134.077,44</span>
          <span className="inline-flex self-start rounded-full border border-acento-borda bg-acento-suave px-2.5 py-1 text-xs font-semibold text-acento">
            ↑ 130% acima de agosto
          </span>
        </PecaFlutuante>

        <PecaFlutuante className="mt-21 w-75 animate-[site-chegar_0.8s_cubic-bezier(.2,.8,.2,1)_1.8s_both] flex-row items-center gap-3 self-start justify-self-end">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-acento-borda bg-acento-suave text-acento">
            <IconeConfere className="size-4" />
          </span>
          <span className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-tinta-forte">Pagamento registrado</span>
            <span className="num text-xs text-tinta2">headliner nacional · R$ 24.000,00</span>
          </span>
        </PecaFlutuante>

        <PecaFlutuante className="mb-16 ml-10 w-68 animate-[site-flutuar_7s_ease-in-out_-2.5s_infinite] self-end justify-self-start">
          <span className="rotulo !text-tinta2">Ponto de equilíbrio</span>
          <span className="flex items-baseline gap-2">
            <span className="cifra num text-2xl text-tinta-forte">964</span>
            <span className="text-xs text-tinta2">pagantes para zerar</span>
          </span>
          <span className="block h-2 rounded-full bg-white/8">
            <span className="block h-2 w-4/5 origin-left ao-entrar animate-[site-brotar-x_1.4s_cubic-bezier(.2,.8,.2,1)_1.4s_both] rounded-full bg-[linear-gradient(90deg,rgba(110,58,232,0.5),#8b5cff)]" />
          </span>
          <span className="text-xs text-tinta3">80% da capacidade de 1.200</span>
        </PecaFlutuante>

        <div className="mb-7.5 mr-6.5 self-end justify-self-end [grid-area:1/1]">
          <CartazPequeno
            cor="violeta"
            data="HOJE · SÁB 19.09"
            serie="Noite do"
            edicao="Charme"
            semente="previa-hoje"
            className="h-49 w-37.5 animate-[site-flutuar-inclinado_8s_ease-in-out_infinite]"
          />
        </div>
      </div>
    </div>
  )
}

function PecaFlutuante({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('vidro-parado relative flex flex-col gap-2 rounded-[18px] px-4.5 py-4 [grid-area:1/1]', className)}>
      {children}
    </div>
  )
}

const ITENS = [
  { rotulo: 'Início', Icone: IconeCasa, ativo: true },
  { rotulo: 'Eventos', Icone: IconeCalendario },
  { rotulo: 'Comparativo', Icone: IconeComparativo },
  { rotulo: 'Mensal', Icone: IconeMensal },
  { rotulo: 'Pessoas', Icone: IconePessoas },
  { rotulo: 'Locais', Icone: IconeLocal },
]

function BarraLateral() {
  return (
    <div className="flex w-53.5 shrink-0 flex-col gap-1 border-r border-linha bg-afundado px-3.5 py-5">
      <Marca className="origin-left scale-[0.72] px-1.5 pb-3" />
      {ITENS.map(({ rotulo, Icone, ativo }) => (
        <span
          key={rotulo}
          className={cn('flex h-9.5 items-center gap-2.5 rounded-[10px] pl-2 pr-3', ativo && 'bg-realce')}
        >
          <span className={cn('h-4 w-0.5 rounded-full', ativo ? 'bg-acento' : 'bg-transparent')} />
          <Icone className={cn('size-4.5', ativo ? 'text-acento' : 'text-tinta4')} />
          <span className={cn('text-base', ativo ? 'font-semibold text-tinta-forte' : 'text-tinta3')}>
            {rotulo}
          </span>
        </span>
      ))}
    </div>
  )
}

const MESES = [22, 16, 30, 12, 20, 24, 15, 28, 32, 96, 31]

const AGENDA = [
  { dia: 'sáb, 19 set', hoje: true, sigla: 'SB', nome: 'Noite do Charme · ed. 15', tom: 'violeta', situacao: 'Confirmado', valor: 'R$ 9.800,00' },
  { dia: 'sáb, 26 set', sigla: 'DS', nome: 'Pagode da Praia · #5', tom: 'ambar', situacao: 'Confirmado', valor: 'R$ 4.164,00' },
  { dia: 'sáb, 3 out', sigla: 'BD', nome: 'Baile da Orla · junho', tom: 'rosa', situacao: 'Planejado', valor: 'R$ 37.020,00' },
] as const

const EMBLEMA = {
  violeta: 'border-[var(--id-violeta-borda)] bg-[var(--id-violeta-suave)] text-[var(--id-violeta)]',
  ambar: 'border-[var(--id-ambar-borda)] bg-[var(--id-ambar-suave)] text-[var(--id-ambar)]',
  rosa: 'border-[var(--id-rosa-borda)] bg-[var(--id-rosa-suave)] text-[var(--id-rosa)]',
} as const

function Inicio() {
  return (
    <div className="palco flex min-w-0 flex-1 flex-col gap-3.5 px-6.5 py-5">
      <div className="flex items-center justify-between">
        <span className="flex flex-col gap-0.5">
          <span className="display text-xl font-bold text-tinta-forte">Início</span>
          <span className="text-xs text-tinta3">setembro de 2026</span>
        </span>
        <span className="gel-lima inline-flex h-9 items-center rounded-[10px] px-3.5 text-sm font-semibold">
          Criar evento
        </span>
      </div>

      <div className="vidro grid grid-cols-2 gap-8 rounded-[18px] px-5 py-4">
        <div className="flex flex-col gap-2.5">
          <span className="rotulo !text-tinta2">Resultado do mês</span>
          <span className="cifra num text-2xl text-[var(--valor-apurado)]">R$ 134.077,44</span>
          <BarraDaPrevia rotulo="Previsto" largura="w-[42%]" cor="bg-[linear-gradient(180deg,#8b5cff,#6e3ae8)]" atraso="[animation-delay:0.2s]" />
          <BarraDaPrevia rotulo="Apurado" largura="w-[92%]" cor="bg-[linear-gradient(180deg,#ddff7a,#bcf23f)]" atraso="[animation-delay:0.45s]" />
        </div>
        <div className="flex flex-col gap-2">
          <span className="rotulo !text-tinta2">Últimos doze meses</span>
          <div className="flex h-25 items-end gap-1.5">
            {MESES.map((altura, indice) => (
              <span
                key={indice}
                className={cn(
                  'flex-1 origin-bottom ao-entrar animate-[site-brotar-y_1.2s_cubic-bezier(.2,.8,.2,1)_both] rounded-[4px_4px_2px_2px]',
                  altura === 96 ? 'bg-white/17' : 'bg-white/9',
                )}
                style={{ height: `${altura}%`, animationDelay: `${indice * 0.08}s` }}
              />
            ))}
            <span
              className="barra-gel-lima flex-1 origin-bottom ao-entrar animate-[site-brotar-y_1.2s_cubic-bezier(.2,.8,.2,1)_both] rounded-[4px_4px_2px_2px]"
              style={{ height: '72%', animationDelay: '0.88s' }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3.5">
        <Indicador rotulo="A pagar em aberto" valor="R$ 133.729,00" apoio={<span className="text-critico">14 vencidas</span>} />
        <Indicador rotulo="Próxima festa" valor="É hoje" apoio="Noite do Charme · 22h00" />
        <Indicador rotulo="Para a próxima zerar" valor="3 pagantes" apoio="de 450 lugares" lima />
      </div>

      <div className="solido overflow-hidden rounded-[16px]">
        <div className="px-4 py-3 text-sm font-semibold text-tinta-forte">Agenda</div>
        {AGENDA.map((linha) => (
          <div
            key={linha.sigla}
            className={cn(
              'grid h-12 grid-cols-[7.5rem_minmax(0,1fr)_8rem_8rem] items-center gap-3 border-t border-linha-sutil px-4',
              'hoje' in linha && 'bg-acento/[0.04]',
            )}
          >
            <span className="num flex items-center gap-1.5 text-xs text-tinta">
              {linha.dia}
              {'hoje' in linha ? (
                <span className="rounded-[5px] bg-acento px-1.5 py-px text-2xs font-bold tracking-[0.06em] text-sobre-acento">
                  HOJE
                </span>
              ) : null}
            </span>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className={cn('grid size-7 shrink-0 place-items-center rounded-[8px] border text-2xs font-bold', EMBLEMA[linha.tom])}>
                {linha.sigla}
              </span>
              <span className="truncate text-base font-medium text-tinta-forte">{linha.nome}</span>
            </span>
            <span>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs font-semibold',
                  linha.situacao === 'Confirmado'
                    ? 'border-violeta-borda bg-violeta-suave text-violeta'
                    : 'border-atencao-borda bg-atencao-suave text-atencao',
                )}
              >
                <span className="size-1 rounded-full bg-current" />
                {linha.situacao}
              </span>
            </span>
            <span className="num text-right text-base font-semibold text-[var(--valor-previsto)]">{linha.valor}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function BarraDaPrevia({ rotulo, largura, cor, atraso }: { rotulo: string; largura: string; cor: string; atraso: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="w-14 text-xs text-tinta3">{rotulo}</span>
      <span className="block h-2 flex-1 rounded-full bg-white/8">
        <span
          className={cn(
            'block h-2 origin-left ao-entrar animate-[site-brotar-x_1.4s_cubic-bezier(.2,.8,.2,1)_both] rounded-full',
            largura,
            cor,
            atraso,
          )}
        />
      </span>
    </span>
  )
}

function Indicador({
  rotulo,
  valor,
  apoio,
  lima = false,
}: {
  rotulo: string
  valor: string
  apoio: React.ReactNode
  lima?: boolean
}) {
  return (
    <div className="vidro flex flex-col gap-1.5 rounded-[16px] px-4 py-3.5">
      <span className="text-xs text-tinta2">{rotulo}</span>
      <span className={cn('cifra num text-xl', lima ? 'text-[var(--valor-apurado)]' : 'text-tinta-forte')}>{valor}</span>
      <span className="text-xs text-tinta3">{apoio}</span>
    </div>
  )
}
