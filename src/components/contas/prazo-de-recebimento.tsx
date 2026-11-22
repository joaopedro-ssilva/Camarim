'use client'

import { useState } from 'react'
import { Etiqueta } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { formatarDataCurta } from '@/lib/dates'
import { situacaoDoRecebimento, type ReceitaComPrazo } from '@/modules/receitas/domain/recebimento'

export interface MudancaDePrazo {
  recebeEm?: string | null
  recebidoEm?: string | null
}

/**
 * A etiqueta de situação da receita, que também é o caminho para dizer quando o
 * dinheiro cai.
 *
 * É a etiqueta, e não um campo novo, por causa da grade: a coluna de ações já
 * está no limite no notebook (CLAUDE.md seção 8), e quase toda receita entra na
 * hora e nunca vai precisar disto. Quem precisa clica no que já está olhando.
 */
export function EtiquetaDeRecebimento({
  receita,
  hoje,
  podeEditar,
  descricao,
  aoMudar,
}: {
  receita: ReceitaComPrazo
  hoje: string
  podeEditar: boolean
  /** Para o leitor de tela dizer de qual linha é. */
  descricao: string
  aoMudar: (mudanca: MudancaDePrazo) => void
}) {
  const [aberto, setAberto] = useState(false)
  const situacao = situacaoDoRecebimento(receita, hoje)
  const recebida = receita.valorRealizadoCentavos !== null

  const etiqueta =
    situacao === 'caiu' ? (
      <Etiqueta tom="acento" comPonto>
        Caiu {formatarDataCurta(receita.recebidoEm ?? hoje)}
      </Etiqueta>
    ) : situacao === 'atrasado' ? (
      <Etiqueta tom="negativo" comPonto>
        Atrasado
      </Etiqueta>
    ) : situacao === 'aguardando' ? (
      <Etiqueta tom="violeta" comPonto>
        Cai {formatarDataCurta(receita.recebeEm ?? hoje)}
      </Etiqueta>
    ) : recebida ? (
      <Etiqueta tom="acento" comPonto>
        Recebido
      </Etiqueta>
    ) : (
      <Etiqueta tom="violeta" comPonto>
        A receber
      </Etiqueta>
    )

  if (!podeEditar) return etiqueta

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-label={`Quando cai o dinheiro de ${descricao}`}
        title="Quando esse dinheiro cai?"
        className="alvo-de-toque rounded-full outline-none hover:brightness-125 focus-visible:ring-2 focus-visible:ring-[var(--acento)]"
      >
        {etiqueta}
      </button>
      {aberto ? (
        <ModalDePrazo
          receita={receita}
          hoje={hoje}
          descricao={descricao}
          aoFechar={() => setAberto(false)}
          aoMudar={(mudanca) => {
            aoMudar(mudanca)
            setAberto(false)
          }}
        />
      ) : null}
    </>
  )
}

function ModalDePrazo({
  receita,
  hoje,
  descricao,
  aoFechar,
  aoMudar,
}: {
  receita: ReceitaComPrazo
  hoje: string
  descricao: string
  aoFechar: () => void
  aoMudar: (mudanca: MudancaDePrazo) => void
}) {
  const [dia, setDia] = useState(receita.recebeEm ?? hoje)
  const caiu = receita.recebidoEm !== null

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Quando esse dinheiro cai?"
      descricao={`${descricao}. Com data, ele entra na fila A receber até você marcar que caiu. O resultado da festa não muda.`}
      largura="estreito"
      rodape={
        <>
          {receita.recebeEm ? (
            <Botao variante="fantasma" onClick={() => aoMudar({ recebeEm: null })}>
              Entrou na hora
            </Botao>
          ) : (
            <Botao variante="fantasma" onClick={aoFechar}>
              Cancelar
            </Botao>
          )}
          {caiu ? (
            <Botao variante="secundario" onClick={() => aoMudar({ recebidoEm: null })}>
              Ainda não caiu
            </Botao>
          ) : null}
          <Botao variante="primario" disabled={!dia} onClick={() => aoMudar({ recebeEm: dia })}>
            Salvar data
          </Botao>
        </>
      }
    >
      <Campo rotulo="Cai em" detalhe="repasse da plataforma, sinal, venda fiado">
        {(props) => (
          <Entrada {...props} type="date" value={dia} onChange={(evento) => setDia(evento.target.value)} />
        )}
      </Campo>
    </Modal>
  )
}
