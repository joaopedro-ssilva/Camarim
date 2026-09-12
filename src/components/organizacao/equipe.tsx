'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Etiqueta } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { Modal } from '@/components/ui/modal'
import { Selecao } from '@/components/ui/selecao'
import { useAvisos } from '@/components/ui/avisos'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'
import { formatarDataCurta } from '@/lib/dates'
import { buscar } from '@/lib/http'
import { DESCRICAO_PAPEL, ROTULO_PAPEL, type Papel } from '@/lib/papeis'
import { chaves } from '@/lib/query'
import type { EquipeVisivel, MembroVisivel } from '@/modules/organizacao/types'
import { reidratarEquipe, type EquipeSerializada } from '@/modules/organizacao/wire'
import { cn } from '@/lib/ui'

/**
 * Equipe da organização (fase 10).
 *
 * Convidar passa pelo `authClient.organization.inviteMember`, do plugin de
 * organização: ele gera o token, grava o convite e dispara o e-mail pela
 * função configurada em `lib/auth.ts`. A tela não inventa token nenhum.
 *
 * **Sem chave da Resend o convite continua funcionando**: o e-mail cai no
 * console do servidor com o link. É o que permite testar o fluxo inteiro antes
 * de o domínio estar configurado — e é por isso que o aviso de sucesso diz
 * "enviamos" e não promete a caixa de entrada.
 */
export function Equipe({
  inicial,
  papelDoUsuario,
  emailDoUsuario,
}: {
  inicial: EquipeVisivel
  papelDoUsuario: Papel
  emailDoUsuario: string
}) {
  const clienteDeQuery = useQueryClient()
  const avisos = useAvisos()
  const [formularioAberto, setFormularioAberto] = useState(false)

  // Só o dono convida e remove (regra de papéis). O resto vê a lista.
  const podeGerenciar = papelDoUsuario === 'owner'

  const { data: equipe = inicial } = useQuery({
    queryKey: chaves.membros(),
    // A rota devolve JSON, onde Date virou string: reidrata antes de guardar no
    // cache, para o componente nunca ver os dois formatos (DESAFIOS.md 1.5).
    queryFn: async () => reidratarEquipe(await buscar<EquipeSerializada>('/api/equipe')),
    initialData: inicial,
  })

  const cancelar = useMutation({
    mutationFn: async (conviteId: string) => {
      const { error } = await authClient.organization.cancelInvitation({ invitationId: conviteId })
      if (error) throw new Error(mensagemDeAuth(error.code, 'não consegui cancelar o convite'))
    },
    onSuccess: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.membros() }),
    onError: (erro) => avisos.falhou('Não consegui cancelar', erro.message),
  })

  const remover = useMutation({
    mutationFn: async (membro: MembroVisivel) => {
      const { error } = await authClient.organization.removeMember({
        memberIdOrEmail: membro.id,
      })
      if (error) throw new Error(mensagemDeAuth(error.code, 'não consegui remover o membro'))
    },
    onSuccess: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.membros() }),
    onError: (erro) => avisos.falhou('Não consegui remover', erro.message),
  })

  return (
    <>
      <ul className="divide-y divide-[var(--linha)]">
        {equipe.membros.map((membro) => (
          <li key={membro.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm text-tinta">{membro.nome}</span>
                <Etiqueta tom={membro.papel === 'owner' ? 'acento' : 'neutro'}>
                  {ROTULO_PAPEL[membro.papel as Papel] ?? membro.papel}
                </Etiqueta>
                {membro.email === emailDoUsuario ? (
                  <span className="text-2xs text-tinta3">você</span>
                ) : null}
              </span>
              <span className="mt-0.5 block truncate text-xs text-tinta3">
                {membro.email}
                <span aria-hidden className="mx-1.5 text-tinta3/50">
                  ·
                </span>
                Desde {formatarDataCurta(membro.desde)}
              </span>
            </div>

            {podeGerenciar && membro.papel !== 'owner' ? (
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={() => remover.mutate(membro)}
                aria-label={`Remover ${membro.nome} da organização`}
              >
                Remover
              </Botao>
            ) : null}
          </li>
        ))}

        {equipe.convites.map((convite) => (
          <li
            key={convite.id}
            className={cn('flex flex-wrap items-center gap-3 px-4 py-3', 'bg-afundado/40')}
          >
            <div className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="truncate text-sm text-tinta2">{convite.email}</span>
                <Etiqueta tom="atencao">Convite pendente</Etiqueta>
              </span>
              <span className="mt-0.5 block text-xs text-tinta3">
                {ROTULO_PAPEL[(convite.papel ?? 'member') as Papel]}
                <span aria-hidden className="mx-1.5 text-tinta3/50">
                  ·
                </span>
                Expira em {formatarDataCurta(convite.expiraEm)}
              </span>
            </div>

            {podeGerenciar ? (
              <Botao
                variante="fantasma"
                tamanho="sm"
                onClick={() => cancelar.mutate(convite.id)}
                aria-label={`Cancelar o convite de ${convite.email}`}
              >
                Cancelar
              </Botao>
            ) : null}
          </li>
        ))}
      </ul>

      {podeGerenciar ? (
        <div className="border-t border-linha px-4 py-3">
          <Botao variante="secundario" onClick={() => setFormularioAberto(true)}>
            Convidar membro
          </Botao>
        </div>
      ) : null}

      {formularioAberto ? (
        <FormularioDeConvite
          aberto
          aoFechar={() => setFormularioAberto(false)}
          aoConvidar={() => clienteDeQuery.invalidateQueries({ queryKey: chaves.membros() })}
        />
      ) : null}
    </>
  )
}

function FormularioDeConvite({
  aberto,
  aoFechar,
  aoConvidar,
}: {
  aberto: boolean
  aoFechar: () => void
  aoConvidar: () => void
}) {
  const avisos = useAvisos()
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<Papel>('member')
  const [erro, setErro] = useState<string | undefined>()

  const convidar = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.organization.inviteMember({
        email: email.trim(),
        role: papel,
      })
      if (error) throw new Error(mensagemDeAuth(error.code, 'não consegui enviar o convite'))
    },
    onSuccess: () => {
      // Aviso de sucesso é exceção aqui: convite é a única ação do sistema
      // cujo efeito acontece FORA da tela — não há linha aparecendo para
      // confirmar que deu certo.
      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Convite enviado',
        detalhe: `${email.trim()} recebeu o link de acesso.`,
      })
      aoConvidar()
      aoFechar()
    },
    onError: (falha) => setErro(falha.message),
  })

  return (
    <Modal
      aberto={aberto}
      aoFechar={aoFechar}
      titulo="Convidar membro"
      descricao="A pessoa recebe um link por e-mail e escolhe a própria senha."
      largura="estreito"
      rodape={
        <>
          <Botao variante="fantasma" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao
            variante="primario"
            carregando={convidar.isPending}
            onClick={() => convidar.mutate()}
          >
            Enviar convite
          </Botao>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(evento) => {
          evento.preventDefault()
          convidar.mutate()
        }}
      >
        <Campo rotulo="E-mail" obrigatorio erro={erro}>
          {(props) => (
            <Entrada
              {...props}
              autoFocus
              type="email"
              value={email}
              onChange={(evento) => {
                setEmail(evento.target.value)
                setErro(undefined)
              }}
              placeholder="socio@produtora.com"
            />
          )}
        </Campo>

        <Campo rotulo="Papel" ajuda={DESCRICAO_PAPEL[papel]}>
          {(props) => (
            <Selecao
              {...props}
              valor={papel}
              aoMudar={(valor) => setPapel(valor as Papel)}
              opcoes={[
                { valor: 'admin', rotulo: ROTULO_PAPEL.admin },
                { valor: 'member', rotulo: ROTULO_PAPEL.member },
              ]}
            />
          )}
        </Campo>

        <button type="submit" hidden aria-hidden tabIndex={-1} />
      </form>
    </Modal>
  )
}
