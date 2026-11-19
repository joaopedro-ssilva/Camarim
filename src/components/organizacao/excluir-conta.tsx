'use client'

import { useState } from 'react'
import { Painel } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'
import type { SituacaoDaConta } from '@/lib/exclusao-de-conta'

/**
 * Excluir a própria conta (LGPD, art. 18, VI), em Configurações.
 *
 * Pede a senha, e o Better Auth confere. O que acontece com as organizações de
 * que a pessoa é dona vem do servidor já calculado (`situacao`), para a tela
 * dizer ANTES, pelo nome, o que impede e o que vai junto — e o gancho
 * `beforeDelete` confere de novo, porque a tela pode estar velha.
 */
export function ExcluirConta({
  situacao,
  organizacaoAtual,
  podeExportarAtual,
}: {
  situacao: SituacaoDaConta
  organizacaoAtual: string
  podeExportarAtual: boolean
}) {
  const [aberto, setAberto] = useState(false)
  const impedida = situacao.impedem.length > 0

  return (
    <Painel titulo="Excluir minha conta" apoio="Apaga o seu login e tira você de todas as equipes.">
      <div className="flex flex-col gap-4 px-6 pb-6">
        {impedida ? (
          <p className="text-sm leading-relaxed text-tinta">
            Você é o único dono de <strong>{juntar(situacao.impedem)}</strong>, que tem outras pessoas
            na equipe. Antes de excluir a conta, torne alguém dono pelo menu da pessoa em Membros.
          </p>
        ) : (
          <p className="text-sm leading-relaxed text-tinta2">
            O que você lançou nas produtoras continua lá, para a equipe. O registro de cada entrada no
            sistema fica guardado por seis meses, como manda o Marco Civil da Internet, e depois é
            apagado.
          </p>
        )}
        <div>
          <Botao variante="perigo" tamanho="sm" disabled={impedida} onClick={() => setAberto(true)}>
            Excluir minha conta
          </Botao>
        </div>
      </div>
      {aberto ? (
        <ConfirmarExclusaoDaConta
          situacao={situacao}
          organizacaoAtual={organizacaoAtual}
          podeExportarAtual={podeExportarAtual}
          aoFechar={() => setAberto(false)}
        />
      ) : null}
    </Painel>
  )
}

function ConfirmarExclusaoDaConta({
  situacao,
  organizacaoAtual,
  podeExportarAtual,
  aoFechar,
}: {
  situacao: SituacaoDaConta
  organizacaoAtual: string
  podeExportarAtual: boolean
  aoFechar: () => void
}) {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | undefined>()
  const [excluindo, setExcluindo] = useState(false)
  const atualVaiJunto = situacao.vaoJunto.includes(organizacaoAtual)

  async function excluir() {
    if (!senha) {
      setErro('digite a sua senha para confirmar')
      return
    }
    setExcluindo(true)
    const { error } = await authClient.deleteUser({ password: senha })
    if (error) {
      setExcluindo(false)
      if (error.code === 'INVALID_PASSWORD') setErro('a senha não confere')
      // A recusa de dono único traz o nome da organização na própria frase.
      else if (error.code === 'DONO_UNICO' && error.message) setErro(error.message)
      else setErro(mensagemDeAuth(error, 'não consegui excluir a conta; tente de novo em instantes'))
      return
    }
    // Sem sessão: a landing. Navegação dura, para nada da casca sobrar em memória.
    window.location.assign('/')
  }

  return (
    <Modal
      aberto
      aoFechar={(aberto) => (aberto ? null : aoFechar())}
      titulo="Excluir minha conta"
      descricao="Não tem como desfazer. Para voltar, só criando uma conta nova."
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="perigo"
            carregando={excluindo}
            onClick={() => void excluir()}
            className="!border-critico-forte !bg-critico-forte !text-white"
          >
            Excluir para sempre
          </Botao>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {situacao.vaoJunto.length > 0 ? (
          <div className="rounded-[var(--raio)] border border-critico-borda bg-critico-suave px-4 py-3.5 text-sm text-tinta">
            Você está sozinho em <strong>{juntar(situacao.vaoJunto)}</strong>: {situacao.vaoJunto.length > 1 ? 'elas são excluídas' : 'ela é excluída'} junto, com todos os eventos, valores e cadastros.
            {atualVaiJunto && podeExportarAtual ? (
              <>
                {' '}
                <a
                  href="/api/organizacao/exportar"
                  download
                  className="font-semibold text-acento underline-offset-2 hover:underline"
                >
                  Baixar os dados da {organizacaoAtual}
                </a>{' '}
                antes.
              </>
            ) : null}
          </div>
        ) : null}
        <Campo rotulo="Sua senha" erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              type="password"
              autoComplete="current-password"
              autoFocus
              value={senha}
              onChange={(evento) => {
                setSenha(evento.target.value)
                setErro(undefined)
              }}
              onKeyDown={(evento) => {
                if (evento.key === 'Enter') void excluir()
              }}
            />
          )}
        </Campo>
      </div>
    </Modal>
  )
}

function juntar(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}`
}
