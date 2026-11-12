'use client'

import Link from 'next/link'
import { Botao } from './botao'
import { Modal } from './modal'

/**
 * "Em breve": a função existe, mas depende de algo que ainda não está ligado.
 *
 * Hoje o único caso é o envio de e-mail (`lib/email-disponivel.ts`): cadastro
 * pelo site, recuperação de senha, convite de equipe e confirmação de e-mail.
 * Sem o modal, cada uma dessas telas dizia "enviamos o link" — e o link nunca
 * chegava. Dizer que ainda não funciona é melhor do que deixar a pessoa
 * esperando na caixa de entrada.
 *
 * `funcao` é o nome da coisa, com maiúscula ("Criar conta pelo site"), e entra
 * no começo da frase. `saida`, quando existe, é o caminho que funciona hoje.
 */
export function ModalEmBreve({
  aberto,
  aoFechar,
  funcao,
  detalhe,
  saida,
}: {
  aberto: boolean
  aoFechar: () => void
  funcao: string
  detalhe?: string
  saida?: { rotulo: string; href: string }
}) {
  return (
    <Modal
      aberto={aberto}
      aoFechar={(estado) => {
        if (!estado) aoFechar()
      }}
      titulo="Em breve"
      largura="estreito"
      rodape={
        saida ? (
          <>
            <Botao variante="fantasma" onClick={aoFechar}>
              Fechar
            </Botao>
            <Botao variante="primario" comoFilho>
              <Link href={saida.href}>{saida.rotulo}</Link>
            </Botao>
          </>
        ) : (
          <Botao variante="primario" onClick={aoFechar}>
            Entendi
          </Botao>
        )
      }
    >
      <div className="flex flex-col gap-3 text-sm leading-relaxed text-tinta2">
        <p>
          <span className="font-semibold text-tinta-forte">{funcao}</span> ainda não está
          funcionando. Depende do envio de e-mail, que entra no ar em breve.
        </p>
        {detalhe ? <p>{detalhe}</p> : null}
      </div>
    </Modal>
  )
}
