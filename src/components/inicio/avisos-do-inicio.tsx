import Link from 'next/link'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import { IconeAlerta, IconeComparativo, IconeConfere } from '@/components/ui/icones'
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
  perguntasPendentes = false,
}: {
  vencidas: { quantidade: number; centavos: number; eventos: number; destino: string }
  semApuracao: { quantidade: number; destino: string }
  /**
   * As seis perguntas do primeiro acesso ainda não foram respondidas nem
   * puladas — quem fechou o navegador no meio.
   *
   * Entra como faixa aqui, e não como redirecionamento do layout, porque
   * pergunta não pode bloquear o uso (auditoria, seção 7). Convite que se
   * ignora, não portão.
   */
  perguntasPendentes?: boolean
}) {
  if (vencidas.quantidade === 0 && semApuracao.quantidade === 0 && !perguntasPendentes) {
    return null
  }

  return (
    <div className="grid gap-3.5 lg:grid-cols-2">
      {perguntasPendentes ? (
        <FaixaDeAviso
          tom="acento"
          empilhado
          icone={<IconeConfere />}
          titulo="Deixe o sistema do seu tamanho"
          acao={
            <Link href="/comecar" className="text-xs font-semibold text-acento hover:underline">
              Responder →
            </Link>
          }
        >
          Seis perguntas decidem quais telas você vê. Tudo isto também fica em Configurações.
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
          {formatarBRL(vencidas.centavos)} em atraso, em{' '}
          {plural(vencidas.eventos, 'evento', 'eventos')}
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
    </div>
  )
}
