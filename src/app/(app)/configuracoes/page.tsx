import Link from 'next/link'
import { CabecalhoDePagina, Conteudo } from '@/components/layout/cabecalho'
import { Painel, RotuloMetrica } from '@/components/ui/basicos'
import { Equipe } from '@/components/organizacao/equipe'
import { DESCRICAO_PAPEL, ROTULO_PAPEL } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import { VERSAO_DOS_TERMOS } from '@/lib/termos'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Configurações' }

/**
 * Configurações da organização.
 *
 * Leitura do perfil e gestão da equipe. Convidar e remover membro passam pelo
 * plugin de organização do Better Auth; esta tela só faz a leitura e a
 * chamada — token e e-mail são dele.
 */
export default async function PaginaDeConfiguracoes() {
  const contexto = await getContextoOrg()
  const [perfil, equipe] = await Promise.all([servico.obterPerfil(), servico.equipe()])

  return (
    <>
      <CabecalhoDePagina titulo="Configurações" apoio={contexto.nomeOrganizacao} />

      <Conteudo className="grid max-w-3xl gap-4">
        <Painel titulo="Organização">
          <dl className="divide-y divide-[var(--linha)]">
            <Linha rotulo="Nome">{contexto.nomeOrganizacao}</Linha>
            <Linha rotulo="Nome fantasia">{perfil.nomeFantasia ?? '—'}</Linha>
            <Linha rotulo="Fuso horário">
              <span className="num">{perfil.timezone}</span>
            </Linha>
          </dl>
        </Painel>

        <Painel titulo="Seu acesso">
          <dl className="divide-y divide-[var(--linha)]">
            <Linha rotulo="Conta">{contexto.emailUsuario}</Linha>
            <Linha rotulo="Papel">
              {ROTULO_PAPEL[contexto.papel]}
              <span className="ml-2 text-xs text-tinta3">
                {DESCRICAO_PAPEL[contexto.papel]}
              </span>
            </Linha>
          </dl>
        </Painel>

        <Painel titulo="Membros" className="scroll-mt-4">
          <Equipe
            inicial={equipe}
            papelDoUsuario={contexto.papel}
            emailDoUsuario={contexto.emailUsuario}
          />
        </Painel>

        <Painel titulo="Legal">
          <dl className="divide-y divide-[var(--linha)]">
            <Linha rotulo="Versão dos termos">
              <span className="num">{VERSAO_DOS_TERMOS}</span>
            </Linha>
            <Linha rotulo="Documentos">
              <Link href="/termos" className="text-acento hover:underline">
                termos de uso
              </Link>
              <span className="mx-2 text-tinta3">·</span>
              <Link href="/privacidade" className="text-acento hover:underline">
                política de privacidade
              </Link>
            </Linha>
          </dl>
        </Painel>
      </Conteudo>
    </>
  )
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2">
      <dt className="w-32 shrink-0">
        <RotuloMetrica>{rotulo}</RotuloMetrica>
      </dt>
      <dd className="min-w-0 flex-1 text-sm text-tinta">{children}</dd>
    </div>
  )
}
