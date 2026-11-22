import Link from 'next/link'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import { IconeAlerta, IconeCaixa, IconeComparativo } from '@/components/ui/icones'
import { formatarBRL } from '@/lib/money'
import { plural } from '@/lib/ui'

/**
 * O que precisa de atenção agora, no vocabulário de aviso do design system:
 * rosa para conta vencida, violeta para festa que já aconteceu e ainda está
 * orçada. Cada faixa leva à tela que resolve.
 *
 * Quando não há nada, a seção some inteira. Um bloco "tudo certo!" ocuparia
 * espaço permanente para dizer que não há informação.
 */
export function AvisosDoInicio({
  vencidas,
  semApuracao,
  recebimentos,
  estoque,
}: {
  vencidas: { quantidade: number; centavos: number; eventos: number; fixos: number; destino: string }
  semApuracao: { quantidade: number; destino: string }
  /** Dinheiro que tinha data para cair e não caiu. */
  recebimentos: { quantidade: number; centavos: number }
  /** Itens abaixo do mínimo que a própria produtora definiu. */
  estoque: { quantidade: number; nomes: string[] }
}) {
  if (
    vencidas.quantidade === 0 &&
    semApuracao.quantidade === 0 &&
    recebimentos.quantidade === 0 &&
    estoque.quantidade === 0
  ) {
    return null
  }

  return (
    <div className="grid gap-3.5 @4xl:grid-cols-2">
      {recebimentos.quantidade > 0 ? (
        <FaixaDeAviso
          tom="critico"
          empilhado
          icone={<IconeAlerta />}
          titulo={plural(recebimentos.quantidade, 'recebimento atrasado', 'recebimentos atrasados')}
          acao={
            <Link href="/a-pagar" className="text-xs font-semibold text-critico hover:underline">
              Ver em Contas →
            </Link>
          }
        >
          {formatarBRL(recebimentos.centavos)} passaram da data e não caíram
        </FaixaDeAviso>
      ) : null}

      {vencidas.quantidade > 0 ? (
        <FaixaDeAviso
          tom="critico"
          empilhado
          icone={<IconeAlerta />}
          titulo={plural(vencidas.quantidade, 'conta vencida', 'contas vencidas')}
          acao={
            <Link href={vencidas.destino} className="text-xs font-semibold text-critico hover:underline">
              Ver contas →
            </Link>
          }
        >
          {formatarBRL(vencidas.centavos)} em atraso
          {vencidas.eventos > 0 ? `, em ${plural(vencidas.eventos, 'evento', 'eventos')}` : ''}
          {vencidas.fixos > 0
            ? `${vencidas.eventos > 0 ? ' e' : ','} ${plural(vencidas.fixos, 'custo fixo', 'custos fixos')}`
            : ''}
        </FaixaDeAviso>
      ) : null}

      {semApuracao.quantidade > 0 ? (
        <FaixaDeAviso
          tom="violeta"
          empilhado
          icone={<IconeComparativo />}
          titulo={
            semApuracao.quantidade === 1
              ? '1 evento aguarda apuração'
              : `${semApuracao.quantidade} eventos aguardam apuração`
          }
          acao={
            <Link
              href={semApuracao.destino}
              className="text-xs font-semibold text-previsto hover:underline"
            >
              Apurar →
            </Link>
          }
        >
          O resultado do mês ainda está parcialmente orçado
        </FaixaDeAviso>
      ) : null}

      {estoque.quantidade > 0 ? (
        <FaixaDeAviso
          tom="atencao"
          empilhado
          icone={<IconeCaixa />}
          titulo={plural(estoque.quantidade, 'item abaixo do mínimo', 'itens abaixo do mínimo')}
          acao={
            <Link href="/estoque" className="text-xs font-semibold text-atencao hover:underline">
              Ver estoque →
            </Link>
          }
        >
          {estoque.nomes.join(', ')}
          {estoque.quantidade > estoque.nomes.length
            ? ` e mais ${estoque.quantidade - estoque.nomes.length}`
            : ''}
        </FaixaDeAviso>
      ) : null}
    </div>
  )
}
