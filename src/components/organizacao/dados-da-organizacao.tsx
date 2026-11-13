'use client'

import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Painel } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { atualizar, mensagemDoErro } from '@/lib/http'
import { plural } from '@/lib/ui'
import { FUSOS_HORARIOS, ROTULO_FUSO } from '@/modules/organizacao/schema'
import { LogoDaProdutora } from './logo-da-produtora'

interface Dados {
  nome: string
  nomeFantasia: string | null
  timezone: string
  logoUrl: string | null
}

/**
 * Dados da organização (design system, Configurações): nome, nome fantasia,
 * fuso e moeda.
 *
 * Diferente da grade, aqui NÃO se salva campo a campo: trocar o fuso muda em
 * que dia cada festa é contada, e isso precisa de um "Salvar" consciente. A
 * barra de baixo conta quantas alterações estão pendentes e oferece descartar.
 *
 * A moeda é fixa em real — multimoeda está fora do escopo (seção 2 da
 * especificação); o campo existe para dizer isso, não para ser editado.
 */
export function DadosDaOrganizacao({
  inicial,
  podeEditar,
}: {
  inicial: Dados
  podeEditar: boolean
}) {
  const router = useRouter()
  const avisos = useAvisos()
  const [salvo, setSalvo] = useState(inicial)
  const [nome, setNome] = useState(inicial.nome)
  const [nomeFantasia, setNomeFantasia] = useState(inicial.nomeFantasia ?? '')
  const [timezone, setTimezone] = useState(inicial.timezone)
  const [erro, setErro] = useState<string | undefined>()

  const alterouNome = nome.trim() !== salvo.nome
  const alterouFantasia = nomeFantasia.trim() !== (salvo.nomeFantasia ?? '')
  const alterouFuso = timezone !== salvo.timezone
  const pendentes = [alterouNome, alterouFantasia, alterouFuso].filter(Boolean).length

  const salvar = useMutation({
    mutationFn: () =>
      atualizar('/api/organizacao/dados', {
        nome: nome.trim(),
        nomeFantasia: nomeFantasia.trim() || null,
        timezone,
      }),
    onSuccess: () => {
      setSalvo((antes) => ({ ...antes, nome: nome.trim(), nomeFantasia: nomeFantasia.trim() || null, timezone }))
      // O nome aparece na barra lateral, que é Server Component.
      router.refresh()
    },
    onError: (falha) => avisos.falhou('Não consegui salvar', mensagemDoErro(falha)),
  })

  function descartar() {
    setNome(salvo.nome)
    setNomeFantasia(salvo.nomeFantasia ?? '')
    setTimezone(salvo.timezone)
    setErro(undefined)
  }

  return (
    <Painel titulo="Dados da organização" apoio="Valem para todos os membros e aparecem nos relatórios.">
      <div className="grid gap-x-5 gap-y-6 px-6 pb-6 sm:grid-cols-2">
        <LogoDaProdutora nome={salvo.nome} logoUrl={inicial.logoUrl} podeEditar={podeEditar} />
        <Campo rotulo="Nome da organização" erro={erro} ajuda="Usado em relatórios e exportações.">
          {(props) => (
            <Entrada
              {...props}
              value={nome}
              disabled={!podeEditar}
              onChange={(evento) => {
                setNome(evento.target.value)
                setErro(undefined)
              }}
            />
          )}
        </Campo>
        <Campo
          rotulo="Nome fantasia"
          detalhe={alterouFantasia ? <span className="font-semibold text-atencao">· editado</span> : null}
          ajuda="Aparece na barra lateral e no seletor de organização."
        >
          {(props) => (
            <Entrada
              {...props}
              value={nomeFantasia}
              disabled={!podeEditar}
              placeholder={nome}
              onChange={(evento) => setNomeFantasia(evento.target.value)}
            />
          )}
        </Campo>
        <Campo
          rotulo="Fuso horário"
          ajuda="Festas que viram a madrugada contam no dia em que começaram."
        >
          {(props) => (
            <Selecao
              {...props}
              valor={timezone}
              desabilitado={!podeEditar}
              aoMudar={setTimezone}
              opcoes={FUSOS_HORARIOS.map((fuso) => ({ valor: fuso, rotulo: ROTULO_FUSO[fuso] }))}
            />
          )}
        </Campo>
        <Campo rotulo="Moeda" ajuda="Todos os valores do sistema usam esta moeda.">
          {(props) => (
            <span
              id={props.id}
              className="flex h-11.5 items-center gap-2.5 rounded-[var(--raio)] border border-linha bg-transparent px-3.5 text-sm text-tinta"
            >
              <span className="text-xs font-bold text-tinta3">R$</span>
              Real brasileiro
            </span>
          )}
        </Campo>
      </div>

      {podeEditar ? (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-linha px-6 py-4">
          <span className="flex items-center gap-2 text-xs text-tinta2">
            {pendentes > 0 ? (
              <>
                <span aria-hidden className="size-2 rounded-full bg-atencao shadow-[0_0_0_3px_rgba(255,194,75,0.18)]" />
                {plural(pendentes, 'alteração não salva', 'alterações não salvas')}
              </>
            ) : (
              <span className="text-tinta3">Tudo salvo</span>
            )}
          </span>
          <span className="flex items-center gap-2">
            <Botao variante="fantasma" disabled={pendentes === 0} onClick={descartar}>
              Descartar
            </Botao>
            <Botao
              variante="primario"
              disabled={pendentes === 0}
              carregando={salvar.isPending}
              onClick={() => {
                if (!nome.trim()) {
                  setErro('dê um nome à organização')
                  return
                }
                salvar.mutate()
              }}
            >
              Salvar alterações
            </Botao>
          </span>
        </footer>
      ) : null}
    </Painel>
  )
}
