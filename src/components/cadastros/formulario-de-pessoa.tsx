'use client'

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada, EntradaValor, LinhaDeCampos } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, criar, ErroDeRequisicao, mensagemDoErro } from '@/lib/http'
import { centavosDeTexto, textoDeCentavos } from '@/lib/money'
import { chaves } from '@/lib/query'
import { cn } from '@/lib/ui'
import { ROTULO_TIPO, type TipoPessoa } from '@/modules/pessoas/schema'
import type { PessoaVisivel } from '@/modules/pessoas/types'

const TIPOS = Object.keys(ROTULO_TIPO) as TipoPessoa[]

interface Rascunho {
  nome: string
  tipos: TipoPessoa[]
  telefone: string
  email: string
  instagram: string
  valorPadrao: string
  chavePix: string
  observacoes: string
}

/**
 * Formulário de pessoa. Serve para criar e editar.
 *
 * Só os cinco campos que a LGPD permite no MVP (seção 5): nome, telefone,
 * e-mail, Instagram e chave Pix. Se aparecer a tentação de pedir CPF para
 * "emitir recibo", ela precisa passar pela política de privacidade primeiro.
 */
export function FormularioDePessoa({
  aberto,
  pessoa,
  aoFechar,
  aoSalvar,
}: {
  aberto: boolean
  pessoa: PessoaVisivel | null
  aoFechar: () => void
  /**
   * Quem abriu recebe a pessoa salva. A grade de custos usa isto para o
   * "Cadastrar pessoa" da célula: cadastra o DJ e já o põe na linha.
   */
  aoSalvar?: (salva: PessoaVisivel) => void
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const editando = pessoa !== null

  const [rascunho, setRascunho] = useState<Rascunho>(() => ({
    nome: pessoa?.nome ?? '',
    tipos: pessoa?.tipos ?? ['dj'],
    telefone: pessoa?.telefone ?? '',
    email: pessoa?.email ?? '',
    instagram: pessoa?.instagram ?? '',
    valorPadrao: textoDeCentavos(pessoa?.valorPadraoCentavos ?? null),
    chavePix: pessoa?.chavePix ?? '',
    observacoes: pessoa?.observacoes ?? '',
  }))
  const [erros, setErros] = useState<Record<string, string[]>>({})

  const salvar = useMutation({
    mutationFn: () => {
      const corpo = {
        nome: rascunho.nome,
        tipos: rascunho.tipos,
        telefone: rascunho.telefone,
        email: rascunho.email,
        instagram: rascunho.instagram,
        valorPadraoCentavos: centavosDeTexto(rascunho.valorPadrao),
        chavePix: rascunho.chavePix,
        observacoes: rascunho.observacoes,
      }
      return pessoa
        ? atualizar<PessoaVisivel>(`/api/pessoas/${pessoa.id}`, corpo)
        : criar<PessoaVisivel>('/api/pessoas', corpo)
    },
    onSuccess: (salva) => {
      clienteDeQuery.invalidateQueries({ queryKey: chaves.pessoas() })
      aoSalvar?.(salva)
      aoFechar()
    },
    onError: (erro) => {
      if (erro instanceof ErroDeRequisicao && erro.campos) {
        setErros(erro.campos)
        return
      }
      avisos.falhou('não consegui salvar', mensagemDoErro(erro))
    },
  })

  function alterar<Chave extends keyof Rascunho>(chave: Chave, valor: Rascunho[Chave]) {
    setRascunho((atual) => ({ ...atual, [chave]: valor }))
    setErros((atuais) => {
      if (!atuais[chave]) return atuais
      const proximos = { ...atuais }
      delete proximos[chave]
      return proximos
    })
  }

  function alternarTipo(tipo: TipoPessoa) {
    const jaTem = rascunho.tipos.includes(tipo)
    // Uma pessoa pode ter mais de um tipo, mas não pode ficar sem nenhum.
    if (jaTem && rascunho.tipos.length === 1) return
    alterar('tipos', jaTem ? rascunho.tipos.filter((item) => item !== tipo) : [...rascunho.tipos, tipo])
  }

  const erro = (chave: string): string | undefined => erros[chave]?.[0]

  return (
    <Modal
      aberto={aberto}
      aoFechar={(estado) => {
        if (!estado) aoFechar()
      }}
      titulo={editando ? `editar ${pessoa.nome}` : 'adicionar pessoa'}
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao variante="primario" carregando={salvar.isPending} onClick={() => salvar.mutate()}>
            {editando ? 'Salvar pessoa' : 'Adicionar pessoa'}
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(evento) => {
          evento.preventDefault()
          salvar.mutate()
        }}
      >
        <Campo rotulo="Nome" obrigatorio erro={erro('nome')}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              value={rascunho.nome}
              onChange={(evento) => alterar('nome', evento.target.value)}
            />
          )}
        </Campo>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-tinta2">
            Tipos
            <span className="ml-1.5 font-normal text-tinta3">pode marcar mais de um</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {TIPOS.map((tipo) => {
              const marcado = rascunho.tipos.includes(tipo)
              return (
                <button
                  key={tipo}
                  type="button"
                  aria-pressed={marcado}
                  onClick={() => alternarTipo(tipo)}
                  className={cn(
                    'rounded-[var(--raio)] border px-2.5 py-1 text-sm transition-colors duration-75',
                    marcado
                      ? 'border-acento bg-acento-suave text-tinta'
                      : 'border-linha-forte text-tinta3 hover:text-tinta2',
                  )}
                >
                  {ROTULO_TIPO[tipo]}
                </button>
              )
            })}
          </div>
          {erro('tipos') ? (
            <p role="alert" className="mt-1 text-xs text-negativo">
              {erro('tipos')}
            </p>
          ) : null}
        </fieldset>

        <LinhaDeCampos>
          <Campo rotulo="Telefone" erro={erro('telefone')}>
            {(props) => (
              <Entrada
                {...props}
                type="tel"
                inputMode="tel"
                placeholder="(11) 99999-8888"
                value={rascunho.telefone}
                onChange={(evento) => alterar('telefone', evento.target.value)}
              />
            )}
          </Campo>
          <Campo rotulo="E-mail" erro={erro('email')}>
            {(props) => (
              <Entrada
                {...props}
                type="email"
                value={rascunho.email}
                onChange={(evento) => alterar('email', evento.target.value)}
              />
            )}
          </Campo>
        </LinhaDeCampos>

        <LinhaDeCampos>
          <Campo rotulo="Instagram" ajuda="Com ou sem @; o link também serve" erro={erro('instagram')}>
            {(props) => (
              <Entrada
                {...props}
                placeholder="@fulano"
                value={rascunho.instagram}
                onChange={(evento) => alterar('instagram', evento.target.value)}
              />
            )}
          </Campo>
          <Campo
            rotulo="Valor padrão"
            ajuda="Preenche o orçado ao vincular em um custo"
            erro={erro('valorPadraoCentavos')}
          >
            {(props) => (
              <EntradaValor
                {...props}
                placeholder="0,00"
                value={rascunho.valorPadrao}
                onChange={(evento) => alterar('valorPadrao', evento.target.value)}
              />
            )}
          </Campo>
        </LinhaDeCampos>

        {/* Minimização (LGPD, docs/REVISAO-DE-FLUXOS-E-LGPD.md): a chave Pix costuma
            ser o CPF, e observação é texto livre. Os termos proíbem documento e dado
            sensível; a tela lembra no lugar onde ele seria digitado. */}
        <Campo
          rotulo="Chave Pix"
          erro={erro('chavePix')}
          ajuda="Prefira e-mail, telefone ou chave aleatória a CPF."
        >
          {(props) => (
            <Entrada
              {...props}
              value={rascunho.chavePix}
              onChange={(evento) => alterar('chavePix', evento.target.value)}
            />
          )}
        </Campo>

        <Campo
          rotulo="Observações"
          erro={erro('observacoes')}
          ajuda="Não anote documento nem dado sensível (saúde, religião e afins)."
        >
          {(props) => (
            <Entrada
              {...props}
              value={rascunho.observacoes}
              onChange={(evento) => alterar('observacoes', evento.target.value)}
            />
          )}
        </Campo>

        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
