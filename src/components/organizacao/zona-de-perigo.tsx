'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { IconeBaixar, IconeLixeira } from '@/components/ui/icones'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'

/**
 * Zona de perigo (design system, Configurações): excluir a organização.
 *
 * Só o dono vê — a página nem renderiza para os outros papéis, e o Better Auth
 * recusa de novo no servidor. A exclusão passa pelo plugin de organização, e as
 * chaves estrangeiras com `on delete cascade` levam junto eventos, contas e
 * cadastros.
 *
 * Como não há desfazer, a confirmação pede o NOME da organização digitado: um
 * clique a mais não protege de nada, ler e digitar o nome protege.
 */
export function ZonaDePerigo({
  nomeDaOrganizacao,
  organizacaoId,
}: {
  nomeDaOrganizacao: string
  /** Só para o Better Auth saber qual apagar; ele confere que você é o dono. */
  organizacaoId: string
}) {
  const [confirmando, setConfirmando] = useState(false)

  return (
    <section className="rounded-[var(--raio-grande)] border border-critico-borda px-6 py-6 [background:linear-gradient(180deg,rgba(255,77,109,0.08)_0%,rgba(255,77,109,0.02)_100%)]">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-[11px] border border-critico-borda bg-critico-suave text-critico [&>svg]:size-[18px]">
          <IconeLixeira />
        </span>
        <h2 className="text-lg font-semibold text-critico">Zona de perigo</h2>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-tinta">
        Excluir a {nomeDaOrganizacao} apaga eventos, contas e cadastros para todos os membros. Não
        tem como desfazer — se quiser uma cópia, baixe os dados antes.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <Botao variante="perigo" onClick={() => setConfirmando(true)}>
          Excluir organização
        </Botao>
        <span className="text-xs text-tinta3">Só o dono vê esta opção.</span>
      </div>

      {confirmando ? (
        <ConfirmarExclusao
          nome={nomeDaOrganizacao}
          organizacaoId={organizacaoId}
          aoFechar={() => setConfirmando(false)}
        />
      ) : null}
    </section>
  )
}

function ConfirmarExclusao({
  nome,
  organizacaoId,
  aoFechar,
}: {
  nome: string
  organizacaoId: string
  aoFechar: () => void
}) {
  const router = useRouter()
  const avisos = useAvisos()
  const [digitado, setDigitado] = useState('')
  const [excluindo, setExcluindo] = useState(false)
  const confere = digitado.trim() === nome

  async function excluir() {
    setExcluindo(true)
    const { error } = await authClient.organization.delete({ organizationId: organizacaoId })
    if (error) {
      setExcluindo(false)
      avisos.falhou('Não consegui excluir', mensagemDeAuth(error, 'tente de novo em instantes'))
      return
    }
    // Sem organização ativa, o layout manda para criar outra — ou para a
    // próxima de que a pessoa é membro.
    router.push('/dashboard')
    router.refresh()
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo="Excluir organização"
      descricao="Apaga tudo, para todos os membros. Não tem como desfazer."
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            disabled={!confere}
            carregando={excluindo}
            onClick={() => void excluir()}
            className="!border-critico-forte !bg-critico-forte !text-white"
          >
            Excluir para sempre
          </Botao>
        </>
      }
    >
      <div className="mb-5 flex items-start gap-3 rounded-[var(--raio)] border border-linha bg-realce px-4 py-3.5">
        <span className="mt-0.5 text-tinta2 [&>svg]:size-[18px]">
          <IconeBaixar />
        </span>
        <span className="min-w-0 text-sm text-tinta">
          Antes, guarde uma cópia: eventos, custos, receitas e cadastros em planilhas.{' '}
          <a
            href="/api/organizacao/exportar"
            download
            className="font-semibold text-acento underline-offset-2 hover:underline"
          >
            Baixar todos os dados
          </a>
        </span>
      </div>
      <Campo rotulo="Digite o nome para confirmar" ajuda={nome}>
        {(props) => (
          <Entrada
            {...props}
            autoFocus
            value={digitado}
            onChange={(evento) => setDigitado(evento.target.value)}
            placeholder={nome}
          />
        )}
      </Campo>
    </Modal>
  )
}
