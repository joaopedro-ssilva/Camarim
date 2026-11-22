'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useAvisos } from '@/components/ui/avisos'
import { Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeCaixa } from '@/components/ui/icones'
import { Modal } from '@/components/ui/modal'
import { CampoDeBusca } from '@/components/ui/segmentado'
import { mensagemDoErro, substituir } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn } from '@/lib/ui'
import { comUnidade, consumoDaFesta, saldoDepoisDaFolha } from '@/modules/estoque/domain/estoque'
import { GRUPOS_DE_ITEM, ROTULO_GRUPO } from '@/modules/estoque/schema'
import type { LinhaDaFolha } from '@/modules/estoque/types'

type Digitado = Record<string, { levado: string; sobrou: string }>

const numero = (texto: string | undefined) => {
  const valor = Number(texto?.trim() || 0)
  return Number.isInteger(valor) && valor >= 0 ? valor : null
}

/**
 * A folha da festa: quanto foi levado do estoque e quanto sobrou.
 *
 * Feita para o fim da noite, no celular: uma linha por item, dois números, um
 * botão. Uma linha por item e tipo no banco: salvar de novo CORRIGE, não soma, e
 * por isso pode ser aberta quantas vezes for preciso.
 */
export function FolhaDaFesta({
  eventoId,
  nomeDoEvento,
  linhas,
  podeEditar,
  aoFechar,
}: {
  eventoId: string
  nomeDoEvento: string
  linhas: LinhaDaFolha[]
  podeEditar: boolean
  aoFechar: () => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [busca, setBusca] = useState('')
  const [digitado, setDigitado] = useState<Digitado>(() =>
    Object.fromEntries(
      linhas.map((linha) => [
        linha.itemId,
        { levado: linha.levado ? String(linha.levado) : '', sobrou: linha.sobrou ? String(linha.sobrou) : '' },
      ]),
    ),
  )

  const calculadas = useMemo(
    () =>
      linhas.map((linha) => {
        const levado = numero(digitado[linha.itemId]?.levado)
        const sobrou = numero(digitado[linha.itemId]?.sobrou)
        const valido = levado !== null && sobrou !== null
        const saldo = valido
          ? saldoDepoisDaFolha(linha.saldo, { levado: linha.levado, sobrou: linha.sobrou }, { levado, sobrou })
          : linha.saldo
        return {
          ...linha,
          novoLevado: levado ?? 0,
          novoSobrou: sobrou ?? 0,
          valido,
          saldoNovo: saldo,
          mudou: valido && (levado !== linha.levado || sobrou !== linha.sobrou),
        }
      }),
    [linhas, digitado],
  )

  const mudadas = calculadas.filter((linha) => linha.mudou)
  const comProblema = calculadas.filter((linha) => !linha.valido || linha.saldoNovo < 0)
  const termo = busca.trim().toLocaleLowerCase('pt-BR')
  const filtradas = termo
    ? calculadas.filter((linha) => linha.nome.toLocaleLowerCase('pt-BR').includes(termo))
    : calculadas

  const salvar = useMutation({
    mutationFn: () =>
      substituir<LinhaDaFolha[]>(`/api/eventos/${eventoId}/estoque`, {
        linhas: mudadas.map((linha) => ({
          itemId: linha.itemId,
          levado: linha.novoLevado,
          sobrou: linha.novoSobrou,
        })),
      }),
    onSuccess: (folha) => {
      clienteDeQuery.setQueryData(chaves.folhaDoEvento(eventoId), folha)
      void clienteDeQuery.invalidateQueries({ queryKey: chaves.estoque(), exact: true })
      void clienteDeQuery.invalidateQueries({ queryKey: ['estoque', 'movimentos'] })
      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Folha salva',
        detalhe: `${mudadas.length === 1 ? '1 item atualizado' : `${mudadas.length} itens atualizados`} no estoque.`,
      })
      aoFechar()
    },
    onError: (falha) => avisos.falhou('Não consegui salvar a folha', mensagemDoErro(falha)),
  })

  function mudar(itemId: string, campo: 'levado' | 'sobrou', valor: string) {
    setDigitado((atual) => ({
      ...atual,
      [itemId]: { levado: atual[itemId]?.levado ?? '', sobrou: atual[itemId]?.sobrou ?? '', [campo]: valor },
    }))
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo="Estoque da festa"
      descricao={nomeDoEvento}
      largura="largo"
      rodape={
        podeEditar && linhas.length > 0 ? (
          <>
            <Botao variante="fantasma" onClick={aoFechar}>
              Cancelar
            </Botao>
            <Botao
              variante="primario"
              carregando={salvar.isPending}
              disabled={mudadas.length === 0 || comProblema.length > 0}
              onClick={() => salvar.mutate()}
            >
              Salvar folha
            </Botao>
          </>
        ) : undefined
      }
    >
      {linhas.length === 0 ? (
        <Vazio
          icone={<IconeCaixa />}
          titulo="Nenhum item no estoque ainda"
          descricao="Cadastre o que você guarda para anotar aqui o que foi levado e o que sobrou."
          acao={
            <Botao variante="secundario" comoFilho>
              <Link href="/estoque">Ir para Estoque</Link>
            </Botao>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm leading-relaxed text-tinta2">
            <strong className="font-semibold text-tinta">Levou</strong> sai do estoque.{' '}
            <strong className="font-semibold text-tinta">Sobrou</strong> volta para ele, mesmo que tenha
            sido comprado só para esta festa.
          </p>
          {linhas.length > 8 ? (
            <CampoDeBusca valor={busca} aoMudar={setBusca} placeholder="Buscar item" rotulo="Buscar item" />
          ) : null}
          {GRUPOS_DE_ITEM.map((grupo) => {
            const doGrupo = filtradas.filter((linha) => linha.grupo === grupo)
            if (doGrupo.length === 0) return null
            return (
              <section key={grupo}>
                <h3 className="rotulo border-b border-linha pb-2">{ROTULO_GRUPO[grupo]}</h3>
                <ul>
                  {doGrupo.map((linha) => {
                    const consumo = consumoDaFesta(linha.novoLevado, linha.novoSobrou)
                    const negativo = linha.saldoNovo < 0
                    return (
                      <li
                        key={linha.itemId}
                        className="grid grid-cols-[minmax(0,1fr)_4.75rem_4.75rem] items-center gap-x-2.5 gap-y-1 border-b border-linha-sutil py-3 sm:grid-cols-[minmax(0,1fr)_6rem_6rem_10rem]"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-tinta-forte">{linha.nome}</span>
                          <span className={cn('num block text-xs', negativo ? 'text-critico' : 'text-tinta3')}>
                            {negativo
                              ? `faltam ${comUnidade(-linha.saldoNovo, linha.unidade)}`
                              : `fica ${comUnidade(linha.saldoNovo, linha.unidade)}`}
                          </span>
                        </span>
                        <CampoDaFolha
                          rotulo="Levou"
                          nome={linha.nome}
                          valor={digitado[linha.itemId]?.levado ?? ''}
                          desabilitado={!podeEditar}
                          invalido={negativo}
                          aoMudar={(valor) => mudar(linha.itemId, 'levado', valor)}
                        />
                        <CampoDaFolha
                          rotulo="Sobrou"
                          nome={linha.nome}
                          valor={digitado[linha.itemId]?.sobrou ?? ''}
                          desabilitado={!podeEditar}
                          aoMudar={(valor) => mudar(linha.itemId, 'sobrou', valor)}
                        />
                        <span className="col-span-3 text-xs text-tinta3 sm:col-span-1 sm:text-right">
                          {consumo !== null ? (
                            <>
                              consumiu{' '}
                              <span className="num font-semibold text-tinta">{comUnidade(consumo, linha.unidade)}</span>
                            </>
                          ) : null}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </Modal>
  )
}

function CampoDaFolha({
  rotulo,
  nome,
  valor,
  desabilitado,
  invalido = false,
  aoMudar,
}: {
  rotulo: string
  nome: string
  valor: string
  desabilitado: boolean
  invalido?: boolean
  aoMudar: (valor: string) => void
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-2xs font-semibold text-tinta3">{rotulo}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={valor}
        disabled={desabilitado}
        aria-label={`${rotulo}: ${nome}`}
        aria-invalid={invalido}
        placeholder="0"
        onChange={(evento) => aoMudar(evento.target.value)}
        className="num h-10 w-full rounded-[var(--raio-pequeno)] border border-linha-forte bg-afundado px-2.5 text-right text-sm font-semibold text-tinta outline-none placeholder:text-tinta4 focus:border-[rgba(188,242,63,0.5)] focus:shadow-[0_0_0_3px_rgba(188,242,63,0.14)] disabled:opacity-50 aria-[invalid=true]:border-[rgba(255,77,109,0.55)]"
      />
    </label>
  )
}
