import Link from 'next/link'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Etiqueta, Painel, Vidro } from '@/components/ui/basicos'
import { IconeBaixar, IconeCalendario, IconeDocumento, IconeEscudo, IconePessoas, IconeRelogio, IconeSetaExterna } from '@/components/ui/icones'
import { AjustesDeTelaDaOrganizacao } from '@/components/organizacao/ajustes-de-tela'
import { AlterarSenha } from '@/components/organizacao/alterar-senha'
import { DadosDaOrganizacao } from '@/components/organizacao/dados-da-organizacao'
import { Equipe } from '@/components/organizacao/equipe'
import { ExcluirConta } from '@/components/organizacao/excluir-conta'
import { SeuNome } from '@/components/organizacao/seu-nome'
import { AbasDeConfiguracoes } from '@/components/organizacao/abas-de-configuracoes'
import { SessoesAbertas } from '@/components/organizacao/sessoes-abertas'
import { situacaoParaExcluirConta } from '@/lib/exclusao-de-conta'
import { minhasSessoes } from '@/lib/sessoes'
import { ZonaDePerigo } from '@/components/organizacao/zona-de-perigo'
import { formatarMesCurto, partesNoTimezone } from '@/lib/dates'
import { descricaoDoAcesso, podeExecutar, rotuloDoAcesso } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import { VERSAO_DOS_TERMOS } from '@/lib/termos'
import { iniciais, plural } from '@/lib/ui'
import { rotuloCurtoDoFuso } from '@/modules/organizacao/schema'
import * as servico from '@/modules/organizacao/service/organizacao.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Configurações' }

/**
 * Configurações da organização (design system, tela Configurações).
 *
 * Em cima, o cartão de vidro com a conta e o seu acesso. Embaixo, quatro abas por
 * assunto: Organização, Equipe, Sua conta, e Dados e segurança. Tudo vem nesta
 * carga: trocar de aba é estado local (`abas-de-configuracoes.tsx`). Convidar e
 * remover membro passam pelo plugin de organização do Better Auth.
 */
export default async function PaginaDeConfiguracoes() {
  const contexto = await getContextoOrg()
  const [perfil, equipe, situacaoDaConta, sessoes] = await Promise.all([
    servico.obterPerfil(),
    servico.equipe(),
    situacaoParaExcluirConta(contexto.usuarioId),
    minhasSessoes(),
  ])

  const desde = perfil.criadoEm ? partesNoTimezone(perfil.criadoEm, contexto.timezone) : null
  const ehDono = contexto.papel === 'owner'

  return (
    <Rota>
      <CabecalhoDePagina titulo="Configurações" apoio="O que vale para a organização inteira" />

      <Vidro className="grid overflow-hidden @5xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-5 px-7 py-7 sm:flex-row sm:items-center">
          {contexto.logoUrl ? (
            <span
              aria-hidden
              className="grid size-21 shrink-0 place-items-center overflow-hidden rounded-[var(--raio-grande)] border border-linha-forte bg-white/[0.04]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- WebP já recomprimido no servidor (lib/imagem.ts). */}
              <img src={contexto.logoUrl} alt="" className="size-full object-contain" />
            </span>
          ) : (
            <span
              aria-hidden
              className="display grid size-21 shrink-0 place-items-center rounded-[var(--raio-grande)] border border-acento-borda bg-[rgba(188,242,63,0.1)] text-2xl font-extrabold text-acento shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_12px_28px_-14px_rgba(188,242,63,0.6)]"
            >
              {iniciais(contexto.nomeOrganizacao)}
            </span>
          )}
          <div className="flex min-w-0 flex-col gap-3">
            <span className="rotulo">Organização</span>
            <h2 className="display truncate text-2xl font-extrabold leading-none text-tinta-forte">
              {contexto.nomeOrganizacao}
            </h2>
            <div className="flex flex-wrap gap-2">
              <Pilula icone={<IconeRelogio />}>{rotuloCurtoDoFuso(perfil.timezone)}</Pilula>
              <Pilula icone={<span className="text-2xs font-bold">R$</span>}>Real brasileiro</Pilula>
              {desde ? (
                <Pilula icone={<IconeCalendario />}>
                  Desde {formatarMesCurto(desde.ano, desde.mes).replace('/', ' 20')}
                </Pilula>
              ) : null}
              <Pilula icone={<IconePessoas />}>
                {plural(equipe.membros.length, 'membro', 'membros')}
              </Pilula>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3.5 border-t border-dashed border-white/[0.12] bg-white/[0.02] px-7 py-7 @5xl:border-l @5xl:border-t-0">
          <span className="rotulo">Seu acesso</span>
          <span className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-10 shrink-0 place-items-center rounded-full border border-linha-forte bg-realce text-xs font-semibold text-tinta"
            >
              {iniciais(contexto.nomeUsuario)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-base font-semibold text-tinta-forte">
                {contexto.nomeUsuario}
              </span>
              <span className="block truncate text-xs text-tinta3">{contexto.emailUsuario}</span>
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-2.5">
            <Etiqueta tom={ehDono ? 'acento' : 'neutro'} comPonto>
              {rotuloDoAcesso(contexto)}
            </Etiqueta>
            <span className="text-xs text-tinta2">
              {ehDono ? 'acesso total' : descricaoDoAcesso(contexto)}
            </span>
          </span>
        </div>
      </Vidro>

      <AbasDeConfiguracoes
        secoes={[
          {
            valor: 'organizacao',
            rotulo: 'Organização',
            conteudo: (
              <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
                <DadosDaOrganizacao
                  inicial={{
                    nome: contexto.nomeOrganizacao,
                    nomeFantasia: perfil.nomeFantasia,
                    logoUrl: perfil.logoUrl,
                    timezone: perfil.timezone,
                  }}
                  podeEditar={podeExecutar(contexto, 'gerenciar_cadastros')}
                />
                <AjustesDeTelaDaOrganizacao
                  inicial={perfil.ajustes}
                  podeEditar={podeExecutar(contexto, 'gerenciar_cadastros')}
                />
              </div>
            ),
          },
          {
            valor: 'equipe',
            rotulo: 'Equipe',
            conteudo: (
              <div className="max-w-3xl">
                <Equipe
                  inicial={equipe}
                  papelDoUsuario={contexto.papel}
                  emailDoUsuario={contexto.emailUsuario}
                  nomeDaOrganizacao={contexto.nomeFantasia ?? contexto.nomeOrganizacao}
                />
              </div>
            ),
          },
          {
            // Nome e senha são da pessoa, não da organização: qualquer papel troca os seus.
            valor: 'conta',
            rotulo: 'Sua conta',
            conteudo: (
              <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
                <div className="flex flex-col gap-6">
                  <SeuNome nomeAtual={contexto.nomeUsuario} email={contexto.emailUsuario} />
                  <AlterarSenha />
                </div>
                <div className="flex flex-col gap-6">
                  <SessoesAbertas inicial={sessoes} timezone={contexto.timezone} />
                  <ExcluirConta
                    situacao={situacaoDaConta}
                    organizacaoAtual={contexto.nomeOrganizacao}
                    podeExportarAtual={podeExecutar(contexto, 'exportar_organizacao')}
                  />
                </div>
              </div>
            ),
          },
          {
            valor: 'dados',
            rotulo: 'Dados e segurança',
            conteudo: (
              <div className="grid grid-cols-1 items-start gap-6 @5xl:grid-cols-2">
                <div className="flex flex-col gap-6">
                  {podeExecutar(contexto, 'ver_atividade') ? (
                    <Painel titulo="Segurança e dados" apoio="O que foi feito na conta, e uma cópia de tudo.">
                      <ul className="border-t border-linha">
                        <LinhaLegal
                          href="/configuracoes/atividade"
                          icone={<IconeEscudo />}
                          titulo="Registro de atividade"
                          apoio="quem criou, alterou ou excluiu o quê, e quando"
                          chamada="Abrir"
                        />
                        {podeExecutar(contexto, 'exportar_organizacao') ? (
                          <LinhaLegal
                            href="/api/organizacao/exportar"
                            baixar
                            icone={<IconeBaixar />}
                            titulo="Exportar todos os dados"
                            apoio="eventos, custos, receitas, estoque e cadastros em planilhas, num .zip"
                            chamada="Baixar"
                          />
                        ) : null}
                      </ul>
                    </Painel>
                  ) : null}
                  <Painel titulo="Legal" apoio="Os termos que você aceitou ao entrar.">
                    <ul className="border-t border-linha">
                      <LinhaLegal
                        href="/termos"
                        icone={<IconeDocumento />}
                        titulo="Termos de uso"
                        apoio={`versão ${VERSAO_DOS_TERMOS}`}
                      />
                      <LinhaLegal
                        href="/privacidade"
                        icone={<IconeEscudo />}
                        titulo="Política de privacidade"
                        apoio="como os dados da produtora são tratados"
                      />
                    </ul>
                  </Painel>
                </div>
                {ehDono ? (
                  <ZonaDePerigo
                    nomeDaOrganizacao={contexto.nomeOrganizacao}
                    organizacaoId={contexto.organizacaoId}
                  />
                ) : null}
              </div>
            ),
          },
        ]}
      />
    </Rota>
  )
}

function Pilula({ icone, children }: { icone: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="vidro-fino inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-tinta [&>span>svg]:size-3.5">
      <span className="flex text-tinta2">{icone}</span>
      {children}
    </span>
  )
}

function LinhaLegal({
  href,
  icone,
  titulo,
  apoio,
  chamada,
  baixar = false,
}: {
  href: string
  icone: React.ReactNode
  titulo: string
  apoio: string
  /** Sem ela, é documento para ler: "Ler" com a seta de link externo. */
  chamada?: string
  /** Arquivo para baixar: `<a download>`, e não navegação do Next. */
  baixar?: boolean
}) {
  const classe = 'flex items-center gap-4 px-6 py-4 transition-colors hover:bg-white/[0.02]'
  const conteudo = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-[11px] border border-linha-forte bg-realce text-tinta2 [&>svg]:size-[18px]">
        {icone}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-tinta-forte">{titulo}</span>
        <span className="block text-xs text-tinta3">{apoio}</span>
      </span>
      <span className="flex items-center gap-1 text-xs font-semibold text-acento">
        {chamada ?? (
          <>
            Ler <IconeSetaExterna className="size-3.5" />
          </>
        )}
      </span>
    </>
  )
  return (
    <li className="border-b border-linha-sutil last:border-0">
      {baixar ? (
        <a href={href} download className={classe}>
          {conteudo}
        </a>
      ) : (
        <Link href={href} className={classe}>
          {conteudo}
        </Link>
      )}
    </li>
  )
}
