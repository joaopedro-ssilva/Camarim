'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Valor, Vazio } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeMais, IconePessoas } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { ModalDeConfirmacao } from '@/components/ui/modal'
import { BarraDeVidro, CampoDeBusca, ControleSegmentado } from '@/components/ui/segmentado'
import { useAvisos } from '@/components/ui/avisos'
import { buscar, mensagemDoErro, remover } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn, iniciais, plural } from '@/lib/ui'
import { combinaComBusca, formatarTelefone, urlDoInstagram } from '@/modules/pessoas/domain/pessoa'
import { COR_DO_TIPO, ROTULO_TIPO, type TipoPessoa } from '@/modules/pessoas/schema'
import { CLASSES_DA_COR } from '@/lib/cores'
import type { PessoaVisivel, ResultadoExclusao } from '@/modules/pessoas/types'
import { useExclusaoComDesfazer, usePendentesDeExclusao } from '@/components/grades/exclusao-adiada'
import { FormularioDePessoa } from './formulario-de-pessoa'

/** Os filtros da barra de vidro. "Outro" fica fora: é resto, não se procura por ele. */
const FILTROS_DE_TIPO: ReadonlyArray<{ valor: TipoPessoa | 'todos'; rotulo: string }> = [
  { valor: 'todos', rotulo: 'Todos' },
  { valor: 'dj', rotulo: ROTULO_TIPO.dj },
  { valor: 'promoter', rotulo: ROTULO_TIPO.promoter },
  { valor: 'equipe', rotulo: ROTULO_TIPO.equipe },
  { valor: 'fornecedor', rotulo: ROTULO_TIPO.fornecedor },
]

/**
 * Cadastro de pessoas (design system, tela Pessoas): DJ, equipe, promoter e
 * fornecedor na MESMA tabela, com `tipos`. Busca e filtro por tipo são locais,
 * sobre a lista já carregada — filtrar não vai ao servidor.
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

  const { data: todasAsPessoas = inicial } = useQuery({
    queryKey: chaves.pessoas(),
    queryFn: () => buscar<PessoaVisivel[]>('/api/pessoas'),
    initialData: inicial,
  })
  const pendentes = usePendentesDeExclusao()
  const pessoas = useMemo(
    () => todasAsPessoas.filter((pessoa) => !pendentes.has(pessoa.id)),
    [todasAsPessoas, pendentes],
  )

  /*
   * Sem custo ligado, a exclusão tem Desfazer, como toda lista. COM custo ela
   * continua pedindo confirmação: apaga os dados pessoais de forma irreversível,
   * e a pessoa precisa ler isso antes.
   */
  const excluirComDesfazer = useExclusaoComDesfazer<PessoaVisivel>({
    chave: chaves.pessoas(),
    url: (id) => `/api/pessoas/${id}`,
    descrever: (pessoa) => pessoa.nome,
    depois: () => void clienteDeQuery.invalidateQueries({ queryKey: chaves.pessoas() }),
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
          titulo: 'Dados pessoais removidos',
          detalhe: `A pessoa aparecia em ${plural(
            resultado.vinculos,
            'linha de custo',
            'linhas de custo',
          )}. O registro contábil ficou, sem nome, telefone, e-mail, Instagram nem Pix.`,
        })
      }
    },
    onError: (erro) => avisos.falhou('Não consegui excluir', mensagemDoErro(erro)),
  })

  const visiveis = useMemo(() => {
    return pessoas.filter((pessoa) => {
      if (tipo !== 'todos' && !pessoa.tipos.includes(tipo)) return false
      return combinaComBusca(pessoa, busca)
    })
  }, [pessoas, busca, tipo])

  return (
    <Rota className="sm:pt-6">
      <CabecalhoDePagina
        titulo="Pessoas"
        apoio={`${plural(visiveis.length, 'pessoa', 'pessoas')} · reusadas em todo evento`}
        acoes={
          podeEditar ? (
            <Botao variante="primario" onClick={() => setCriando(true)}>
              <IconeMais className="size-4" />
              Adicionar pessoa
            </Botao>
          ) : null
        }
      />

      <BarraDeVidro className="flex-wrap">
        <CampoDeBusca
          comAtalho
          valor={busca}
          aoMudar={setBusca}
          placeholder="Buscar por nome, @ ou telefone"
          rotulo="Buscar pessoa"
          className="basis-60"
        />
        <ControleSegmentado
          rotulo="Tipo de pessoa"
          valor={tipo}
          aoMudar={setTipo}
          opcoes={FILTROS_DE_TIPO}
          className="max-w-full min-w-0 overflow-x-auto"
        />
      </BarraDeVidro>

      <section className="solido overflow-hidden rounded-[var(--raio-grande)]">
        {visiveis.length === 0 ? (
          <Vazio
            icone={<IconePessoas />}
            titulo={pessoas.length === 0 ? 'Nenhuma pessoa cadastrada' : 'Nada com esse filtro'}
            descricao={
              pessoas.length === 0
                ? 'Cadastre os DJs e a equipe uma vez. Depois é só escolher na grade de custos, com o cachê já preenchido.'
                : 'Mude a busca ou o tipo.'
            }
            acao={
              pessoas.length === 0 && podeEditar ? (
                <Botao variante="secundario" onClick={() => setCriando(true)}>
                  Adicionar pessoa
                </Botao>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela-leitura w-full [&_thead_th]:!border-t-0">
              <thead>
                <tr>
                  <th className="!pl-6">Pessoa</th>
                  <th className="hidden w-32 @xl:table-cell">Tipo</th>
                  <th className="hidden w-80 @5xl:table-cell">Contato</th>
                  <th className="w-36 text-right">Valor padrão</th>
                  <th className="w-14 !pr-4" />
                </tr>
              </thead>
              <tbody>
                {visiveis.map((pessoa) => (
                  <tr key={pessoa.id} className={cn(!pessoa.ativo && 'opacity-55')}>
                    <td className="max-w-0 !pl-6">
                      <span className="flex min-w-0 items-center gap-3">
                        <span
                          aria-hidden
                          className="grid size-9.5 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-xs font-semibold text-tinta"
                        >
                          {iniciais(pessoa.nome)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-md font-semibold text-tinta-forte">
                            {pessoa.nome}
                          </span>
                          {/* Tela estreita: o tipo desce para baixo do nome, e a coluna sai. */}
                          <span className="mt-1 block @xl:hidden">
                            <EtiquetasDeTipo tipos={pessoa.tipos} />
                          </span>
                          {!pessoa.ativo ? (
                            <span className="text-2xs text-tinta3">Inativa</span>
                          ) : pessoa.emUso > 0 ? (
                            <span className="text-2xs text-tinta3">
                              em {plural(pessoa.emUso, 'custo', 'custos')}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </td>
                    <td className="hidden @xl:table-cell">
                      <EtiquetasDeTipo tipos={pessoa.tipos} />
                    </td>
                    <td className="hidden @5xl:table-cell">
                      <span className="num flex flex-wrap items-center gap-x-3 text-sm text-tinta">
                        {pessoa.telefone ? <span>{formatarTelefone(pessoa.telefone)}</span> : null}
                        {pessoa.instagram ? (
                          <a
                            href={urlDoInstagram(pessoa.instagram) ?? undefined}
                            target="_blank"
                            rel="noreferrer"
                            className="text-violeta hover:underline"
                          >
                            @{pessoa.instagram}
                          </a>
                        ) : null}
                        {!pessoa.telefone && !pessoa.instagram ? (
                          <span className="text-tinta3">—</span>
                        ) : null}
                      </span>
                    </td>
                    <td className="text-right">
                      {pessoa.valorPadraoCentavos !== null ? (
                        <>
                          <Valor
                            centavos={pessoa.valorPadraoCentavos}
                            className="block text-md font-semibold text-tinta-forte"
                          />
                          <span className="text-2xs text-tinta3">por evento</span>
                        </>
                      ) : (
                        <span className="text-sm text-tinta3">—</span>
                      )}
                    </td>
                    <td className="!pr-4 text-right">
                      <Menu
                        titulo={pessoa.nome}
                        gatilho={
                          <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${pessoa.nome}`}>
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
                            aoEscolher: () =>
                              pessoa.emUso > 0 ? setExcluindo(pessoa) : excluirComDesfazer(pessoa.id),
                            perigo: true,
                            desabilitado: !podeEditar,
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
          titulo={`Excluir ${excluindo.nome}?`}
          descricao={
            excluindo.emUso > 0
              ? `Esta pessoa aparece em ${plural(
                  excluindo.emUso,
                  'linha de custo',
                  'linhas de custo',
                )}. Os dados pessoais dela serão apagados de forma irreversível e o registro contábil vai continuar existindo, sem identificação. O histórico financeiro dos eventos não muda.`
              : 'A pessoa será apagada do banco. Não dá para desfazer.'
          }
          textoConfirmar={excluindo.emUso > 0 ? 'Apagar dados pessoais' : 'Excluir pessoa'}
          carregando={excluir.isPending}
          aoConfirmar={() => excluir.mutate(excluindo)}
        />
      ) : null}
    </Rota>
  )
}

/** As fichas de tipo de uma pessoa, com a cor FIXA de cada tipo (COR_DO_TIPO). */
function EtiquetasDeTipo({ tipos }: { tipos: ReadonlyArray<keyof typeof COR_DO_TIPO> }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {tipos.map((tipoDaPessoa) => {
        const cor = CLASSES_DA_COR[COR_DO_TIPO[tipoDaPessoa]]
        return (
          <Etiqueta
            key={tipoDaPessoa}
            tom="livre"
            className={cn('border-[color-mix(in_oklab,currentColor_30%,transparent)]', cor.faixa, cor.texto)}
          >
            {ROTULO_TIPO[tipoDaPessoa]}
          </Etiqueta>
        )
      })}
    </span>
  )
}
