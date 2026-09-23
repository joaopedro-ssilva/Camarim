import Link from 'next/link'
import { AceitarConvite } from '@/components/organizacao/aceitar-convite'
import { CartaoDeEntrada, Destaque } from '@/components/layout/cartao-de-entrada'
import { Botao } from '@/components/ui/botao'
import { ROTULO_PAPEL, type Papel } from '@/lib/papeis'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Convite' }

type Contexto = { params: Promise<{ id: string }> }

/**
 * O outro lado do convite.
 *
 * Fica no grupo `(auth)` porque quem chega aqui pode não ter conta ainda — e o
 * layout de `(app)` exige organização na sessão, que é exatamente o que esta
 * página serve para conseguir.
 *
 * A LEITURA é do servidor, que tem o banco; só o ACEITE vai pelo Better Auth,
 * que confere o e-mail e cria o vínculo. Ler pelo cliente falhava quando a
 * sessão era de outro e-mail, e a tela dizia "expirou" para quem só estava na
 * conta errada.
 */
export default async function PaginaDeConvite({ params }: Contexto) {
  const convite = await servico.conviteAberto((await params).id)

  if (!convite || convite.status !== 'pending' || convite.expirado) {
    return (
      <CartaoDeEntrada
        titulo={
          <>
            Convite <Destaque>indisponível.</Destaque>
          </>
        }
        apoio={
          <>
            {!convite
              ? 'Este link não corresponde a nenhum convite.'
              : convite.expirado
                ? 'Este convite venceu.'
                : 'Este convite já foi usado ou cancelado.'}{' '}
            Peça um novo para quem administra a produtora.
          </>
        }
      >
        <Botao variante="secundario" comoFilho>
          <Link href="/entrar">Ir para a entrada</Link>
        </Botao>
      </CartaoDeEntrada>
    )
  }

  return (
    <AceitarConvite
      conviteId={convite.id}
      email={convite.email}
      organizacao={convite.organizacaoNome}
      papel={ROTULO_PAPEL[(convite.papel ?? 'member') as Papel] ?? 'membro'}
    />
  )
}
