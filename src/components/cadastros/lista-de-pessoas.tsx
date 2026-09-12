'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { BarraDeFiltros, CabecalhoDePagina } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Entrada } from '@/components/ui/campo'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { ModalDeConfirmacao } from '@/components/ui/modal'
import { FiltroSimples } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { buscar, mensagemDoErro, remover } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, plural } from '@/lib/ui'
import {
  combinaComBusca,
  formatarTelefone,
  urlDoInstagram,
} from '@/modules/pessoas/domain/pessoa'
import { COR_DO_TIPO, ROTULO_TIPO, type TipoPessoa } from '@/modules/pessoas/schema'
import { CLASSES_DA_COR } from '@/lib/cores'
import type { PessoaVisivel, ResultadoExclusao } from '@/modules/pessoas/types'
import { FormularioDePessoa } from './formulario-de-pessoa'

/**
 * Cadastro de pessoas: DJ, equipe, promoter e fornecedor na MESMA tabela, com
 * `tipos` (seção 12). A busca é local, sobre a lista já carregada — filtrar
 * não vai ao servidor.
 */
export function ListaDePessoas({
  inicial,
  podeEditar,
}: {
  inicial: PessoaVisivel[]
  podeEditar: boolean
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()

  const [busca, setBusca] = useState('')
  const [tipo, setTipo] = useState<TipoPessoa | 'todos'>('todos')
  const [editando, setEditando] = useState<PessoaVisivel | null>(null)
  const [criando, setCriando] = useState(false)
  const [excluindo, setExcluindo] = useState<PessoaVisivel | null>(null)

  const { data: pessoas = inicial } = useQuery({
    queryKey: chaves.pessoas(),
    queryFn: () => buscar<PessoaVisivel[]>('/api/pessoas'),
    initialData: inicial,
  })

  /**
   * Exclusão com LGPD: o servidor decide entre apagar e anonimizar, e a
   * interface conta qual dos dois aconteceu. O titular tem direito de saber que
   * o registro contábil sobreviveu sem os dados dele.
   */
  const excluir = useMutation({
    mutationFn: (pessoa: PessoaVisivel) => remover<ResultadoExclusao>(`/api/pessoas/${pessoa.id}`),
    onSuccess: (resultado) => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pessoas() })
      setExcluindo(null)
      if (resultado.acao === 'anonimizada') {
        avisos.avisar({
          tipo: 'neutro',
          titulo: 'dados pessoais removidos',
          detalhe: `a pessoa aparecia em ${plural(
            resultado.vinculos,
            'linha de custo',
            'linhas de custo',
          )}. o registro contábil ficou, sem nome, telefone, e-mail, Instagram nem Pix.`,
        })
      }
    },
    onError: (erro) => avisos.falhou('não consegui excluir', mensagemDoErro(erro)),
  })

  const visiveis = useMemo(() => {
    return pessoas.filter((pessoa) => {
      if (tipo !== 'todos' && !pessoa.tipos.includes(tipo)) return false
      return combinaComBusca(pessoa, busca)
    })
  }, [pessoas, busca, tipo])

  return (
    <>
      <CabecalhoDePagina
        titulo="Pessoas"
        apoio={`${plural(visiveis.length, 'pessoa', 'pessoas')} · reusadas em todo evento`}
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={() => setCriando(true)}>
              Adicionar pessoa
            </Botao>
          ) : null
        }
      />

      <BarraDeFiltros>
        <Entrada
          type="search"
          placeholder="Buscar por nome, @ ou telefone"
          aria-label="Buscar pessoa"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
          className="h-8 w-full max-w-64 text-sm"
        />
        <FiltroSimples
          rotulo="Tipo"
          valor={tipo}
          aoMudar={(valor) => setTipo(valor as TipoPessoa | 'todos')}
          opcoes={[
            { valor: 'todos', rotulo: 'Todos os tipos' },
            ...Object.entries(ROTULO_TIPO).map(([valor, rotulo]) => ({ valor, rotulo })),
          ]}
        />
      </BarraDeFiltros>

      {visiveis.length === 0 ? (
        <Vazio
          titulo={pessoas.length === 0 ? 'nenhuma pessoa cadastrada' : 'nada com esse filtro'}
          descricao={
            pessoas.length === 0
              ? 'cadastre os DJs e a equipe uma vez. depois é só escolher na grade de custos, com o cachê já preenchido.'
              : 'mude a busca ou o tipo.'
          }
          acao={
            pessoas.length === 0 && podeEditar ? (
              <Botao variante="primario" onClick={() => setCriando(true)}>
                Adicionar pessoa
              </Botao>
            ) : null
          }
        />
      ) : (
        <ul className="divide-y divide-[var(--linha)]">
          {visiveis.map((pessoa) => (
            <li
              key={pessoa.id}
              className="flex items-start gap-3 px-3 py-2.5 hover:bg-realce/50 sm:px-4"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-tinta">{pessoa.nome}</span>
                  {/*
                    Um chip por tipo, na cor de identidade do tipo.

                    Antes era `rotularTipos()`, que juntava tudo num texto cinza
                    ("DJ · Fornecedor"). Cinza sobre quase-preto não dá contraste
                    nenhum, e a tela ficava uma coluna de nomes sem hierarquia —
                    foi a reclamação. Chip separado também deixa o olho varrer a
                    coluna procurando "quem é DJ" sem ler palavra por palavra.

                    `rotularTipos` continua existindo e testado: é o formato
                    certo para texto corrido (CSV, e-mail, título).
                  */}
                  {pessoa.tipos.map((tipo) => (
                    <Etiqueta
                      key={tipo}
                      className={cn(
                        'border-transparent',
                        CLASSES_DA_COR[COR_DO_TIPO[tipo]].faixa,
                        CLASSES_DA_COR[COR_DO_TIPO[tipo]].texto,
                      )}
                    >
                      {ROTULO_TIPO[tipo]}
                    </Etiqueta>
                  ))}
                  {!pessoa.ativo ? <Etiqueta tom="apagado">inativa</Etiqueta> : null}
                </div>
                <div className="num mt-0.5 flex flex-wrap gap-x-3 text-xs text-tinta3">
                  {pessoa.telefone ? <span>{formatarTelefone(pessoa.telefone)}</span> : null}
                  {pessoa.instagram ? (
                    <a
                      href={urlDoInstagram(pessoa.instagram) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                      className="hover:text-tinta2 hover:underline"
                    >
                      @{pessoa.instagram}
                    </a>
                  ) : null}
                  {pessoa.emUso > 0 ? (
                    <span>{plural(pessoa.emUso, 'evento', 'eventos')}</span>
                  ) : null}
                </div>
              </div>

              {pessoa.valorPadraoCentavos !== null ? (
                <span className="shrink-0 pt-0.5 text-right">
                  <Valor centavos={pessoa.valorPadraoCentavos} />
                  <span className="block text-2xs text-tinta3">Valor padrão</span>
                </span>
              ) : null}

              <Menu
                gatilho={
                  <Botao variante="fantasma" tamanho="icone" aria-label={`Ações de ${pessoa.nome}`}>
                    <IconeReticencias />
                  </Botao>
                }
                itens={[
                  {
                    rotulo: 'Editar',
                    aoEscolher: () => setEditando(pessoa),
                    desabilitado: !podeEditar,
                  },
                  {
                    rotulo: 'Excluir',
                    aoEscolher: () => setExcluindo(pessoa),
                    perigo: true,
                    desabilitado: !podeEditar,
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      {criando || editando ? (
        <FormularioDePessoa
          aberto
          pessoa={editando}
          aoFechar={() => {
            setCriando(false)
            setEditando(null)
          }}
        />
      ) : null}

      {excluindo ? (
        <ModalDeConfirmacao
          aberto
          aoFechar={() => setExcluindo(null)}
          titulo={`excluir ${excluindo.nome}?`}
          descricao={
            excluindo.emUso > 0
              ? `esta pessoa aparece em ${plural(
                  excluindo.emUso,
                  'linha de custo',
                  'linhas de custo',
                )}. os dados pessoais dela serão apagados de forma irreversível e o registro contábil vai continuar existindo, sem identificação. o histórico financeiro dos eventos não muda.`
              : 'a pessoa será apagada do banco. não dá para desfazer.'
          }
          textoConfirmar={excluindo.emUso > 0 ? 'Apagar dados pessoais' : 'Excluir'}
          carregando={excluir.isPending}
          aoConfirmar={() => excluir.mutate(excluindo)}
        />
      ) : null}
    </>
  )
}
