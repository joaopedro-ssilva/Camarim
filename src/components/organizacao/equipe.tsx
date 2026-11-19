'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Contador, Etiqueta } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeEnvelope, IconeMais } from '@/components/ui/icones'
import { IconeReticencias, Menu } from '@/components/ui/menu'
import { useAvisos } from '@/components/ui/avisos'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { useEmailDisponivel } from '@/components/providers/email'
import { authClient, mensagemDeAuth } from '@/lib/auth-client'
import { formatarDataCurta } from '@/lib/dates'
import { atualizar, buscar, criar, mensagemDoErro } from '@/lib/http'
import { ModalDeConfirmacao } from '@/components/ui/modal'
import { DESCRICAO_PAPEL, ROTULO_PAPEL, type Papel } from '@/lib/papeis'
import { chaves } from '@/lib/query'
import {
  DESCRICAO_MODO_DE_ACESSO,
  MODOS_DE_ACESSO,
  ROTULO_MODO_DE_ACESSO,
  type ModoDeAcesso,
} from '@/modules/organizacao/schema'
import type { EquipeVisivel, MembroVisivel } from '@/modules/organizacao/types'
import { AcessoPorEvento } from './acesso-por-evento'
import { SairDaOrganizacao } from './sair-da-organizacao'
import { reidratarEquipe, type EquipeSerializada } from '@/modules/organizacao/wire'
import { cn, iniciais } from '@/lib/ui'

/**
 * Membros da organização (design system, Configurações).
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
  nomeDaOrganizacao,
}: {
  inicial: EquipeVisivel
  papelDoUsuario: Papel
  emailDoUsuario: string
  /** Para a pergunta de "Sair da organização". */
  nomeDaOrganizacao: string
}) {
  const clienteDeQuery = useQueryClient()
  const router = useRouter()
  const avisos = useAvisos()
  const [email, setEmail] = useState('')
  const [papel, setPapel] = useState<Papel>('member')
  const [erro, setErro] = useState<string | undefined>()

  // Só o dono convida e remove (regra de papéis). O resto vê a lista.
  const podeGerenciar = papelDoUsuario === 'owner'

  const { data: equipe = inicial } = useQuery({
    queryKey: chaves.membros(),
    // A rota devolve JSON, onde Date virou string: reidrata antes de guardar no
    // cache, para o componente nunca ver os dois formatos (DESAFIOS.md 1.5).
    queryFn: async () => reidratarEquipe(await buscar<EquipeSerializada>('/api/equipe')),
    initialData: inicial,
  })

  function invalidar() {
    clienteDeQuery.invalidateQueries({ queryKey: chaves.membros() })
  }

  // O convite é um link por e-mail: sem envio, a pessoa convidada nunca o recebe.
  const emailDisponivel = useEmailDisponivel()
  const [emBreve, setEmBreve] = useState(false)

  const convidar = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.organization.inviteMember({
        email: email.trim(),
        role: papel,
      })
      if (error) throw new Error(mensagemDeAuth(error, 'não consegui enviar o convite'))
    },
    onSuccess: () => {
      // Aviso de sucesso é exceção aqui: convite é a única ação do sistema
      // cujo efeito acontece FORA da tela.
      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Convite enviado',
        detalhe: `${email.trim()} recebeu o link de acesso.`,
      })
      setEmail('')
      invalidar()
    },
    onError: (falha) => setErro(falha.message),
  })

  const cancelar = useMutation({
    mutationFn: async (conviteId: string) => {
      const { error } = await authClient.organization.cancelInvitation({ invitationId: conviteId })
      if (error) throw new Error(mensagemDeAuth(error, 'não consegui cancelar o convite'))
    },
    onSuccess: invalidar,
    onError: (falha) => avisos.falhou('Não consegui cancelar', falha.message),
  })

  /*
   * Reenviar: o mesmo convite, link novo no e-mail e prazo renovado (`resend` do
   * Better Auth). Antes, o caminho era cancelar e convidar de novo — e escolher
   * o papel outra vez.
   */
  const reenviar = useMutation({
    mutationFn: async (convite: { email: string; papel: string | null }) => {
      if (!emailDisponivel) {
        setEmBreve(true)
        return false
      }
      const { error } = await authClient.organization.inviteMember({
        email: convite.email,
        role: (convite.papel ?? 'member') as Papel,
        resend: true,
      })
      if (error) throw new Error(mensagemDeAuth(error, 'não consegui reenviar o convite'))
      return true
    },
    onSuccess: (enviado, convite) => {
      if (!enviado) return
      avisos.avisar({
        tipo: 'neutro',
        titulo: 'Convite reenviado',
        detalhe: `${convite.email} recebeu um link novo, válido por mais 7 dias.`,
      })
      invalidar()
    },
    onError: (falha) => avisos.falhou('Não consegui reenviar', falha.message),
  })

  const remover = useMutation({
    mutationFn: async (membro: MembroVisivel) => {
      const { error } = await authClient.organization.removeMember({ memberIdOrEmail: membro.id })
      if (error) throw new Error(mensagemDeAuth(error, 'não consegui remover o membro'))
    },
    onSuccess: invalidar,
    onError: (falha) => avisos.falhou('Não consegui remover', falha.message),
  })

  const donos = equipe.membros.filter((membro) => membro.papel === 'owner').length
  const [tornandoDono, setTornandoDono] = useState<MembroVisivel | null>(null)
  const [deixandoDeSerDono, setDeixandoDeSerDono] = useState(false)

  const tornarDono = useMutation({
    mutationFn: (membro: MembroVisivel) => criar(`/api/equipe/${membro.id}/dono`, {}),
    onSuccess: () => {
      setTornandoDono(null)
      invalidar()
      // "Excluir minha conta" deixa de estar impedido com outro dono, e isso é
      // calculado no servidor (lib/exclusao-de-conta.ts).
      router.refresh()
    },
    onError: (falha) => {
      setTornandoDono(null)
      avisos.falhou('Não consegui tornar dono', mensagemDoErro(falha))
    },
  })

  // Deixar de ser dono muda o que ESTA pessoa pode na tela inteira (menu,
  // Configurações): navegação dura, como em sair, para a casca se redesenhar.
  const deixarDeSerDono = useMutation({
    mutationFn: () => criar('/api/equipe/deixar-de-ser-dono', {}),
    onSuccess: () => window.location.assign('/configuracoes'),
    onError: (falha) => {
      setDeixandoDeSerDono(false)
      avisos.falhou('Não consegui deixar de ser dono', mensagemDoErro(falha))
    },
  })

  /** De quem é a janela "quais eventos esta pessoa vê" aberta agora. */
  const [escolhendoEventos, setEscolhendoEventos] = useState<MembroVisivel | null>(null)

  const mudarAcesso = useMutation({
    mutationFn: ({ membro, acesso }: { membro: MembroVisivel; acesso: ModoDeAcesso }) =>
      atualizar(`/api/equipe/${membro.id}`, { acesso }),
    onMutate: async ({ membro, acesso }) => {
      await clienteDeQuery.cancelQueries({ queryKey: chaves.membros(), exact: true })
      const antes = clienteDeQuery.getQueryData<EquipeVisivel>(chaves.membros())
      clienteDeQuery.setQueryData<EquipeVisivel>(chaves.membros(), (atual) =>
        atual
          ? {
              ...atual,
              membros: atual.membros.map((item) =>
                item.id === membro.id
                  ? {
                      ...item,
                      restrito: acesso === 'por_evento',
                      papel: acesso === 'por_evento' ? 'member' : acesso,
                    }
                  : item,
              ),
            }
          : atual,
      )
      return { antes }
    },
    onSuccess: (_resposta, { membro, acesso }) => {
      // Acabou de virar "por evento" sem nenhum evento: a pessoa não vê nada
      // até alguém escolher. Abre a escolha já, em vez de deixar o dono achar.
      if (acesso === 'por_evento' && membro.eventosLiberados === 0) {
        setEscolhendoEventos({ ...membro, restrito: true })
      }
    },
    onError: (falha, _variaveis, contexto) => {
      if (contexto?.antes) clienteDeQuery.setQueryData(chaves.membros(), contexto.antes)
      avisos.falhou('Não consegui mudar o acesso', mensagemDoErro(falha))
    },
    onSettled: () => clienteDeQuery.invalidateQueries({ queryKey: chaves.membros(), exact: true }),
  })

  return (
    <section id="membros" className="solido scroll-mt-6 overflow-hidden rounded-[var(--raio-grande)]">
      <header className="px-6 pb-4 pt-5">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold text-tinta-forte">Membros</h2>
          <Contador valor={equipe.membros.length} />
        </div>
        <p className="mt-0.5 text-xs text-tinta3">Quem entra na produtora com você.</p>
      </header>

      <ul className="border-t border-linha">
        {equipe.membros.map((membro) => {
          const ehVoce = membro.email === emailDoUsuario
          return (
            <li key={membro.id} className="flex items-center gap-3 border-b border-linha-sutil px-6 py-4">
              <span
                aria-hidden
                className="grid size-11 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-xs font-semibold text-tinta ring-2 ring-white/[0.04] ring-offset-2 ring-offset-[var(--fundo-elevado)]"
              >
                {iniciais(membro.nome)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="truncate text-base font-semibold text-tinta-forte">{membro.nome}</span>
                  {ehVoce ? <span className="text-xs text-tinta3">você</span> : null}
                </span>
                <span className="block truncate text-xs text-tinta3">
                  {membro.email} · desde {formatarDataCurta(membro.desde)}
                </span>
                {membro.restrito ? (
                  podeGerenciar ? (
                    // Duas peças que quebram de linha inteiras e alinhadas à
                    // esquerda. Num botão só, o texto quebrava no meio e
                    // centralizado, encavalado sob o nome, na coluna estreita.
                    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs">
                      <span className="whitespace-nowrap text-tinta2">
                        {rotuloDeEventos(membro.eventosLiberados)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEscolhendoEventos(membro)}
                        className="alvo-de-toque whitespace-nowrap font-semibold text-acento hover:underline"
                      >
                        Escolher eventos
                      </button>
                    </span>
                  ) : (
                    <span className="mt-0.5 block text-xs text-tinta2">
                      {rotuloDeEventos(membro.eventosLiberados)}
                    </span>
                  )
                ) : null}
              </span>
              {podeGerenciar && membro.papel !== 'owner' ? (
                <select
                  value={modoDoMembro(membro)}
                  onChange={(evento) =>
                    mudarAcesso.mutate({ membro, acesso: evento.target.value as ModoDeAcesso })
                  }
                  aria-label={`Acesso de ${membro.nome}`}
                  title={DESCRICAO_MODO_DE_ACESSO[modoDoMembro(membro)]}
                  className="h-9 rounded-[var(--raio-pequeno)] border border-linha-forte bg-afundado px-2.5 text-xs font-semibold text-tinta [&>option]:bg-realce"
                >
                  {MODOS_DE_ACESSO.map((modo) => (
                    <option key={modo} value={modo}>
                      {ROTULO_MODO_DE_ACESSO[modo]}
                    </option>
                  ))}
                </select>
              ) : (
                <Etiqueta tom={membro.papel === 'owner' ? 'acento' : 'neutro'} comPonto>
                  {membro.restrito
                    ? ROTULO_MODO_DE_ACESSO.por_evento
                    : (ROTULO_PAPEL[membro.papel as Papel] ?? membro.papel)}
                </Etiqueta>
              )}
              {podeGerenciar && membro.papel !== 'owner' ? (
                <Menu
                  titulo={membro.nome}
                  gatilho={
                    <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações de ${membro.nome}`}>
                      <IconeReticencias />
                    </Botao>
                  }
                  itens={[
                    { rotulo: 'Tornar dono', aoEscolher: () => setTornandoDono(membro) },
                    { rotulo: 'Remover da organização', aoEscolher: () => remover.mutate(membro), perigo: true },
                  ]}
                />
              ) : (
                <span className="w-8" aria-hidden />
              )}
            </li>
          )
        })}

        {equipe.convites.map((convite) => (
          <li
            key={convite.id}
            className="flex items-center gap-3 border-b border-linha-sutil bg-white/[0.015] px-6 py-4"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-dashed border-linha-forte text-tinta3 [&>svg]:size-[18px]">
              <IconeEnvelope />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-tinta2">{convite.email}</span>
              <span className="block text-xs text-tinta3">
                {ROTULO_PAPEL[(convite.papel ?? 'member') as Papel]} · expira em{' '}
                {formatarDataCurta(convite.expiraEm)}
              </span>
            </span>
            <Etiqueta tom="atencao" comPonto>
              Convite pendente
            </Etiqueta>
            {podeGerenciar ? (
              <Menu
                titulo={convite.email}
                gatilho={
                  <Botao variante="fantasma" tamanho="icone-sm" aria-label={`Ações do convite de ${convite.email}`}>
                    <IconeReticencias />
                  </Botao>
                }
                itens={[
                  {
                    rotulo: 'Reenviar convite',
                    aoEscolher: () => reenviar.mutate({ email: convite.email, papel: convite.papel }),
                  },
                  { rotulo: 'Cancelar convite', aoEscolher: () => cancelar.mutate(convite.id), perigo: true },
                ]}
              />
            ) : (
              <span className="w-8" aria-hidden />
            )}
          </li>
        ))}
      </ul>

      {podeGerenciar ? (
        <form
          className="flex flex-col gap-2.5 px-6 py-5"
          onSubmit={(evento) => {
            evento.preventDefault()
            if (!emailDisponivel) {
              setEmBreve(true)
              return
            }
            if (!email.trim()) {
              setErro('escreva o e-mail de quem você quer convidar')
              return
            }
            convidar.mutate()
          }}
        >
          <label htmlFor="convite-email" className="rotulo">
            Convidar por e-mail
          </label>
          <div className="flex flex-wrap gap-2.5">
            <span
              className={cn(
                'flex h-11.5 min-w-0 flex-1 basis-56 items-center gap-2.5 rounded-[var(--raio)] border border-linha-forte bg-afundado px-3.5',
                'focus-within:border-[rgba(188,242,63,0.5)] focus-within:shadow-[0_0_0_3px_rgba(188,242,63,0.14)]',
                erro && 'border-[rgba(255,77,109,0.55)]',
              )}
            >
              <IconeEnvelope className="size-4 shrink-0 text-tinta3" />
              <input
                id="convite-email"
                type="email"
                value={email}
                onChange={(evento) => {
                  setEmail(evento.target.value)
                  setErro(undefined)
                }}
                placeholder="nome@produtora.com.br"
                aria-invalid={Boolean(erro)}
                className="min-w-0 flex-1 bg-transparent text-sm text-tinta outline-none placeholder:text-tinta3"
              />
            </span>
            <Botao type="submit" variante="secundario" carregando={convidar.isPending}>
              <IconeMais className="size-4" />
              Convidar
            </Botao>
          </div>
          {erro ? (
            <p role="alert" className="text-xs text-critico">
              {erro}
            </p>
          ) : (
            <p className="flex flex-wrap items-center gap-2 text-xs text-tinta3">
              Entra como
              <select
                value={papel}
                onChange={(evento) => setPapel(evento.target.value as Papel)}
                aria-label="Papel do convidado"
                className="rounded-[8px] border border-linha-forte bg-afundado px-2 py-1 text-xs font-semibold text-tinta [&>option]:bg-realce"
              >
                <option value="member">{ROTULO_PAPEL.member}</option>
                <option value="admin">{ROTULO_PAPEL.admin}</option>
              </select>
              <span>· {DESCRICAO_PAPEL[papel]}</span>
            </p>
          )}
        </form>
      ) : null}

      <footer className="flex flex-wrap items-center gap-3 border-t border-linha px-6 py-4">
        <Etiqueta tom={papelDoUsuario === 'owner' ? 'acento' : 'neutro'} comPonto>
          {ROTULO_PAPEL[papelDoUsuario]}
        </Etiqueta>
        <span className="text-xs text-tinta2">{DESCRICAO_PAPEL[papelDoUsuario]}.</span>
        {/*
         * O dono só sai, ou deixa de ser dono, se houver OUTRO dono
         * (lib/sair-da-organizacao.ts e organizacao.service.deixarDeSerDono). O
         * único dono vê o caminho: tornar alguém dono, no menu do membro.
         */}
        {papelDoUsuario !== 'owner' || donos > 1 ? (
          <span className="ml-auto flex flex-wrap gap-2">
            {papelDoUsuario === 'owner' ? (
              <Botao variante="fantasma" tamanho="sm" onClick={() => setDeixandoDeSerDono(true)}>
                Deixar de ser dono
              </Botao>
            ) : null}
            <SairDaOrganizacao nomeDaOrganizacao={nomeDaOrganizacao} />
          </span>
        ) : equipe.membros.length > 1 ? (
          <span className="w-full text-xs text-tinta3">
            Para passar a conta a outra pessoa, use “Tornar dono” no menu dela.
          </span>
        ) : null}
      </footer>
      <ModalDeConfirmacao
        aberto={tornandoDono !== null}
        aoFechar={(aberto) => (aberto ? null : setTornandoDono(null))}
        titulo={`Tornar ${tornandoDono?.nome ?? ''} dono?`}
        descricao="Passa a fazer tudo o que você faz: convidar e remover gente, ver o registro de atividade, exportar e até excluir a organização. Você continua dono também — para passar a conta de vez, depois use “Deixar de ser dono”."
        textoConfirmar="Tornar dono"
        aoConfirmar={() => tornandoDono && tornarDono.mutate(tornandoDono)}
        carregando={tornarDono.isPending}
      />
      <ModalDeConfirmacao
        aberto={deixandoDeSerDono}
        aoFechar={setDeixandoDeSerDono}
        titulo="Deixar de ser dono?"
        descricao="Você passa a gestor: continua criando e editando eventos e cadastros, mas deixa de convidar e remover gente, ver o registro de atividade e excluir a organização. Só outro dono devolve a posse."
        textoConfirmar="Deixar de ser dono"
        aoConfirmar={() => deixarDeSerDono.mutate()}
        carregando={deixarDeSerDono.isPending}
      />
      {escolhendoEventos ? (
        <AcessoPorEvento membro={escolhendoEventos} aoFechar={() => setEscolhendoEventos(null)} />
      ) : null}
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Convidar pessoas para a equipe"
        detalhe="Quando estiver no ar, quem você convidar recebe um link por e-mail e entra com a própria senha, no papel que você escolher."
      />
    </section>
  )
}

/** Gestor, visualizador ou por evento — o que o seletor mostra. */
function modoDoMembro(membro: MembroVisivel): ModoDeAcesso {
  if (membro.restrito) return 'por_evento'
  return membro.papel === 'admin' ? 'admin' : 'member'
}

function rotuloDeEventos(quantos: number): string {
  if (quantos === 0) return 'Nenhum evento liberado'
  return quantos === 1 ? 'Vê 1 evento' : `Vê ${quantos} eventos`
}
