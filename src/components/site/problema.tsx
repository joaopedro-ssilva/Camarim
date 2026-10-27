import type { ReactNode } from 'react'
import { IconeConfere, IconeFechar } from '@/components/ui/icones'
import { NOME_DO_PRODUTO } from '@/lib/marca'
import { cn } from '@/lib/ui'
import { Acende, CONTEINER_DO_SITE, Sobrancelha } from './basicos'

/**
 * "O problema": seis dores de planilha, cada uma num cartão que IMITA uma
 * planilha — barra de fórmula no alto, grade de células no meio. O cursor lima
 * piscando na barra é o único elemento do sistema dentro do cartão.
 */
export function Problema() {
  return (
    <section id="problema" className={`${CONTEINER_DO_SITE} flex scroll-mt-6 flex-col gap-13 pt-24 sm:pt-30`}>
      <div className="flex flex-col gap-5.5">
        <Sobrancelha tom="rosa">O problema</Sobrancelha>
        <h2 className="site-titulo max-w-245 text-tinta-forte">
          Você produz festa. <Acende tom="rosa">Não deveria morar numa planilha.</Acende>
        </h2>
        <p className="max-w-165 text-pretty text-lg leading-relaxed text-tinta2">
          Planilha é ótima para lista de convidados. Para o caixa de uma produtora, ela esconde erro,
          esquece imposto e não avisa nada.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <CartaoDePlanilha
          formula="=B12-B13"
          titulo="Uma coluna apagada e o lucro some."
          texto="Fórmula quebrada não avisa. Você só descobre quando o número não bate — geralmente na hora de pagar alguém."
        >
          <span className="flex items-center gap-3.5">
            <span className="site-celula-grande animate-[site-brilhar_2.4s_ease-in-out_infinite] font-mono font-bold text-critico [text-shadow:0_0_24px_rgba(255,77,109,0.55)]">
              #REF!
            </span>
            <span className="mt-7.5 self-start border-l-[12px] border-t-[12px] border-l-transparent border-t-[#ff4d6d]" />
          </span>
        </CartaoDePlanilha>

        <CartaoDePlanilha
          formula="Salvar como…"
          titulo="Cada edição vira um arquivo novo."
          texto="Comparar a festa de hoje com a de três meses atrás vira arqueologia entre abas, anexos e pastas."
        >
          <span className="flex flex-col gap-1.5 font-mono text-sm">
            <span className="text-tinta4 line-through">festa_sabado.xlsx</span>
            <span className="text-tinta4 line-through">festa_sabado_FINAL.xlsx</span>
            <span className="flex items-center text-tinta-forte">
              festa_sabado_FINAL_v3_agora_vai.xlsx
              <Cursor />
            </span>
          </span>
        </CartaoDePlanilha>

        <CartaoDePlanilha
          formula="=SOMA(C2:C19)"
          titulo="O imposto ficou fora da conta."
          texto="A planilha soma o que você mandou somar. O lucro que você comemorou já tinha 8% a menos."
        >
          <span className="flex flex-col gap-1.5">
            <span className="site-celula font-mono font-bold text-tinta">R$ 130.600</span>
            <span className="animate-[site-marcar_5s_ease-in-out_infinite_both] font-mono text-xs text-critico">
              − imposto esquecido: R$ 18.960
            </span>
          </span>
        </CartaoDePlanilha>

        <CartaoDePlanilha
          formula="Vencimento"
          titulo="Ninguém avisa que o cachê vence amanhã."
          texto="Conta a pagar em planilha é um lembrete que depende de você lembrar de abrir a planilha."
        >
          <span className="flex items-center gap-4">
            <span className="site-celula font-mono font-bold text-tinta">20/10</span>
            <span className="animate-[site-pulso-ambar_1.8s_ease-out_infinite] rounded-full border border-atencao-borda bg-atencao-suave px-3 py-1.5 text-xs font-semibold text-atencao">
              vence amanhã?
            </span>
          </span>
        </CartaoDePlanilha>

        <CartaoDePlanilha
          formula="=?"
          titulo="Ponto de equilíbrio no chute."
          texto="Quantos ingressos faltam para empatar? Na planilha, só depois de uma fórmula que ninguém confere."
        >
          <span className="cartaz site-celula whitespace-nowrap text-tinta">
            Quantos pagantes
            <span className="animate-[site-piscar_1.4s_steps(1)_infinite] text-critico">?</span>
          </span>
        </CartaoDePlanilha>

        <CartaoDePlanilha
          formula="Compartilhado"
          titulo="Três sócios, quatro verdades."
          texto="Cada um com uma cópia no WhatsApp. A certa é a que foi mandada por último — talvez."
        >
          <span className="flex items-center">
            {[
              ['planilha (1).xlsx', '-rotate-4'],
              ['planilha_joao.xlsx', 'rotate-3 -ml-4.5'],
              ['planilha (2).xlsx', '-rotate-2 -ml-4.5'],
              ['planilha_certa.xlsx', 'rotate-5 -ml-4.5'],
            ].map(([nome, giro]) => (
              <span
                key={nome}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-linha-forte bg-realce px-2.75 py-2 font-mono text-xs text-tinta2 shadow-[0_10px_20px_-10px_rgba(0,0,0,0.8)]',
                  giro,
                )}
              >
                <span className="h-2.5 w-2 rounded-[2px] bg-[#9fd424]" />
                {nome}
              </span>
            ))}
          </span>
        </CartaoDePlanilha>
      </div>
    </section>
  )
}

function Cursor() {
  return <span aria-hidden className="ml-0.5 inline-block h-3.75 w-0.5 animate-[site-piscar_1.1s_steps(1)_infinite] bg-acento" />
}

function CartaoDePlanilha({
  formula,
  titulo,
  texto,
  children,
}: {
  formula: string
  titulo: string
  texto: string
  children: ReactNode
}) {
  return (
    <article className="flex min-h-75 flex-col overflow-hidden rounded-[20px] border border-[#1d1b28] bg-[#0e0d14] shadow-[0_30px_60px_-40px_rgba(0,0,0,0.9)]">
      <div className="flex h-9.5 shrink-0 items-center gap-2.5 border-b border-[#1d1b28] bg-afundado px-4">
        <span className="font-serif text-md italic text-tinta3">fx</span>
        <span className="h-4 w-px bg-linha" />
        <span className="flex items-center whitespace-nowrap font-mono text-xs text-tinta2">
          {formula}
          <Cursor />
        </span>
      </div>
      <div aria-hidden className="site-grade-de-planilha flex h-29.5 shrink-0 items-center overflow-hidden border-b border-[#1d1b28] px-5.5">
        {children}
      </div>
      <div className="flex flex-col gap-2 px-5.5 py-4.5">
        <h3 className="text-lg font-semibold tracking-[-0.01em] text-tinta-forte">{titulo}</h3>
        <p className="text-pretty text-base leading-normal text-tinta3">{texto}</p>
      </div>
    </article>
  )
}

const LINHAS: Array<[string, string, ReactNode]> = [
  ['Previsto × real', 'Na mesma coluna, apagando o que era previsão', 'Previsto em violeta, apurado em lima, lado a lado'],
  ['Imposto', 'Lembrar de descontar na fórmula', 'Calculado sozinho sobre a receita bruta'],
  ['Contas a pagar', 'Uma aba que ninguém abre', 'Agrupadas por vencimento, com comprovante e pagamento parcial'],
  ['Ponto de equilíbrio', 'No chute', 'Quantos pagantes faltam, com a conta à mostra'],
  ['Comparar festas', 'Abrir doze arquivos', 'Todas lado a lado, ordenadas por resultado'],
  ['Festa que vira a madrugada', 'Cai no dia errado', 'Conta no dia em que começou'],
  ['Vendas fora da bilheteria', 'Anotadas no bloco de notas', 'Entram sozinhas na receita do evento'],
  ['Equipe', 'Arquivo circulando no WhatsApp', 'Cada sócio com o próprio acesso'],
]

/**
 * "Planilha × Camarim": uma tabela de verdade (é comparação linha a linha), e
 * no celular cada linha vira um bloco com as duas respostas empilhadas.
 */
export function Comparacao() {
  return (
    <section id="comparacao" className={`${CONTEINER_DO_SITE} flex scroll-mt-6 flex-col gap-13 pt-28 sm:pt-32.5`}>
      <div className="flex flex-col items-center gap-5.5 text-center">
        <Sobrancelha>
          Planilha × {NOME_DO_PRODUTO}
        </Sobrancelha>
        <h2 className="site-titulo max-w-245 text-tinta-forte">
          O que a planilha deixa com você, <Acende>o {NOME_DO_PRODUTO} resolve.</Acende>
        </h2>
      </div>

      <div className="overflow-hidden rounded-[24px] border border-[#1d1b28] bg-[#0a0910] shadow-[0_40px_90px_-50px_rgba(0,0,0,0.9)]">
        <table className="w-full border-collapse text-left">
          <thead className="hidden md:table-header-group">
            <tr className="h-16.5">
              <th className="w-72.5" />
              <th className="site-grade-de-planilha border-l border-[#1d1b28] px-6.5 text-xs font-bold tracking-[0.16em] text-tinta3">
                NA PLANILHA
              </th>
              <th className="border-l border-acento/25 bg-[linear-gradient(180deg,rgba(188,242,63,0.12),rgba(188,242,63,0.04))] px-6.5 text-xs font-bold tracking-[0.16em] text-acento">
                NO {NOME_DO_PRODUTO.toLocaleUpperCase('pt-BR')}
              </th>
            </tr>
          </thead>
          <tbody>
            {LINHAS.map(([assunto, planilha, sistema]) => (
              <tr key={assunto} className="flex flex-col border-t border-[#1d1b28] first:border-t-0 md:table-row md:first:border-t">
                <th scope="row" className="px-6.5 pb-1 pt-5 text-md font-semibold text-tinta-forte md:w-72.5 md:py-5">
                  {assunto}
                </th>
                <td className="site-grade-de-planilha px-6.5 py-2 md:border-l md:border-[#1d1b28] md:py-5">
                  <span className="flex items-center gap-3">
                    <span className="grid size-5.5 shrink-0 place-items-center rounded-full bg-critico-suave text-critico">
                      <IconeFechar className="size-3" />
                    </span>
                    <span className="font-mono text-sm text-tinta3">{planilha}</span>
                  </span>
                </td>
                <td className="relative overflow-hidden bg-acento/[0.035] px-6.5 pb-5 pt-2 md:border-l md:border-acento/25 md:py-5">
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-0 w-2/5 animate-[site-varrer_5s_ease-in-out_infinite] bg-[linear-gradient(90deg,rgba(188,242,63,0)_0%,rgba(188,242,63,0.10)_50%,rgba(188,242,63,0)_100%)]"
                  />
                  <span className="relative flex items-center gap-3">
                    <span className="grid size-5.5 shrink-0 place-items-center rounded-full bg-acento-suave text-acento">
                      <IconeConfere className="size-3" />
                    </span>
                    <span className="text-md font-medium text-tinta">{sistema}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
