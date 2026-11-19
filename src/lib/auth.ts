/**
 * Better Auth com plugin `organization`.
 *
 * Decisões que não devem ser mexidas no meio do desenvolvimento (seção 3 da
 * especificação — a versão está fixada sem `^` no package.json):
 *
 *  - `generateId: 'uuid'`: faz o Better Auth emitir UUID em vez do id opaco
 *    padrão. É o que permite `organizacao_id uuid` em todas as tabelas de dados
 *    e FK de verdade para `organization.id`.
 *  - rate limit com storage em banco: na Vercel, memória é por instância.
 *  - `nextCookies()` por último na lista de plugins; é requisito do plugin.
 *  - papéis nativos owner/admin/member gravados como estão. A tradução para
 *    dono/gestor/visualizador acontece só na exibição (lib/papeis.ts).
 */
import { and, asc, desc, eq } from 'drizzle-orm'
import { betterAuth } from 'better-auth'
import { APIError } from 'better-auth/api'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import { headers } from 'next/headers'
import { organization as pluginOrganizacao } from 'better-auth/plugins'
import { db } from '@/db'
import { NOME_MAXIMO, validarNomeDaPessoa } from '@/lib/nome-da-pessoa'
import { limparExpirados } from '@/lib/limpeza'
import { registrarAcesso } from '@/lib/registro-de-acesso'
import {
  account,
  invitation,
  member,
  organization,
  rateLimit,
  session,
  user,
  verification,
} from '@/db/schema'
import { registrarNaEquipe } from './registro-de-equipe'
import { esquecerAcessos } from './saida-da-equipe'
import { apagarImagensDaOrganizacao } from './armazenamento'
import { prepararExclusaoDaConta } from './exclusao-de-conta'
import {
  enviarAprovacaoDeTrocaDeEmail,
  enviarConfirmacaoDoNovoEmail,
  enviarConviteDeMembro,
  enviarRecuperacaoDeSenha,
  enviarVerificacaoDeConta,
} from './email'
import { VERSAO_DOS_TERMOS } from './termos'

const urlBase = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'

function exigir(nome: string): string {
  const valor = process.env[nome]
  if (!valor) throw new Error(`${nome} não definida. Veja .env.example.`)
  return valor
}

/** O nome limpo, ou recusa com o código que a tela traduz (lib/auth-client.ts). */
function nomeAceito(bruto: string): string {
  const validado = validarNomeDaPessoa(bruto)
  if (!validado.ok) {
    throw new APIError('BAD_REQUEST', {
      code: 'NOME_INVALIDO',
      message: `o nome precisa ter entre 1 e ${NOME_MAXIMO} caracteres`,
    })
  }
  return validado.nome
}

export const auth = betterAuth({
  appName: 'Camarim',
  baseURL: urlBase,
  secret: exigir('BETTER_AUTH_SECRET'),

  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: { user, session, account, verification, organization, member, invitation, rateLimit },
  }),

  advanced: {
    database: {
      generateId: 'uuid',
    },
  },

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user: usuario, url }) => {
      await enviarRecuperacaoDeSenha(usuario.email, url)
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    // Quem tenta entrar sem ter confirmado recebe um link novo. A tela diz
    // "reenviamos o link" (lib/auth-client.ts); sem isto era mentira, e quem
    // perdia o link de 24h ficava sem caminho para entrar. Limite próprio em
    // /sign-in/email (5 por minuto) segura o abuso.
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user: usuario, url }) => {
      // Na troca de e-mail, o Better Auth chama esta mesma função com o endereço
      // NOVO no usuário. O do banco ainda é o antigo: é assim que se sabe qual
      // texto mandar — "confirme sua conta" para quem já tem conta confundiria.
      const [noBanco] = await db
        .select({ email: user.email })
        .from(user)
        .where(eq(user.id, usuario.id))
      if (noBanco && noBanco.email !== usuario.email) {
        await enviarConfirmacaoDoNovoEmail(usuario.email, url)
        return
      }
      await enviarVerificacaoDeConta(usuario.email, url)
    },
  },

  user: {
    additionalFields: {
      // LGPD: aceite dos termos, com versão e data. Gravado pelo SERVIDOR, no
      // cadastro e no aceite de versão nova: a versão aceita entrada só para o
      // cliente poder dizer "aceitei", e os ganchos abaixo sobrescrevem o valor.
      // A data não aceita entrada nenhuma.
      termosVersao: { type: 'string', required: false, input: true },
      termosAceitosEm: { type: 'date', required: false, input: false },
    },
    // Trocar o próprio e-mail (o login). Dois passos: o endereço ATUAL aprova e
    // o NOVO confirma — só então o login muda. Antes da confirmação, nada muda.
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user: usuario, newEmail, url }) => {
        await enviarAprovacaoDeTrocaDeEmail(usuario.email, newEmail, url)
      },
    },
    // Excluir a própria conta, com a senha. O que acontece com as organizações de
    // que a pessoa é dona — e quando isso impede — é lib/exclusao-de-conta.ts.
    deleteUser: {
      enabled: true,
      beforeDelete: async (usuario) => {
        await prepararExclusaoDaConta(usuario.id)
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        // LGPD: a data e a versão do aceite são carimbadas pelo SERVIDOR. O
        // formulário só pode dizer que aceitou; ele não escolhe quando nem o quê.
        before: async (usuario) => ({
          data: {
            ...usuario,
            name: nomeAceito(usuario.name),
            termosVersao: VERSAO_DOS_TERMOS,
            termosAceitosEm: new Date(),
          },
        }),
      },
      update: {
        before: async (dados) => {
          let limpos = dados
          // Trocar o próprio nome (Configurações) passa pelo /update-user do
          // Better Auth, que aceita qualquer string. A regra é a mesma da tela.
          if (limpos.name !== undefined) limpos = { ...limpos, name: nomeAceito(limpos.name) }
          // Aceite de versão nova dos termos (organizacao/aceite-dos-termos.tsx).
          // O cliente só diz QUE aceitou: versão e data são carimbadas aqui,
          // seja qual for o valor que ele mandou.
          if ('termosVersao' in limpos) {
            limpos = { ...limpos, termosVersao: VERSAO_DOS_TERMOS, termosAceitosEm: new Date() }
          }
          return { data: limpos }
        },
      },
    },

    session: {
      create: {
        /**
         * Carimba a organização ativa na sessão, no login.
         *
         * A aplicação descobre o tenant por `lib/tenant.ts`, que lê a tabela
         * `member` a cada request — e continua assim, porque é o caminho que o
         * RLS acompanha. Mas os endpoints do plugin de organização (convidar,
         * remover membro) leem `session.activeOrganizationId`, e sem ele
         * respondem `ORGANIZATION_NOT_FOUND` mesmo com o usuário sendo dono.
         *
         * A alternativa seria o cliente mandar o `organizationId` na chamada.
         * Ela funciona — o plugin confere a permissão do chamador — mas coloca
         * o id do tenant na mão do navegador, que é exatamente o que a regra
         * inviolável nº 4 evita. Carimbar no servidor mantém a regra intacta.
         *
         * Quem tem mais de uma organização entra na ÚLTIMA que usou: a da sessão
         * mais recente que ainda aponta para uma organização de que a pessoa é
         * membro (o seletor da barra lateral grava a troca na sessão). Sem
         * sessão anterior — primeiro login, ou saiu de todos os aparelhos —, a
         * primeira de que é membro. Tudo lido no servidor, das tabelas do Better
         * Auth; nada vem do navegador.
         */
        before: async (sessao) => {
          const ultima = await db
            .select({ organizacaoId: session.activeOrganizationId })
            .from(session)
            .innerJoin(
              member,
              and(
                eq(member.userId, session.userId),
                eq(member.organizationId, session.activeOrganizationId),
              ),
            )
            .where(eq(session.userId, sessao.userId))
            .orderBy(desc(session.updatedAt))
            .limit(1)

          const primeira = ultima[0]
            ? []
            : await db
                .select({ organizacaoId: member.organizationId })
                .from(member)
                .where(eq(member.userId, sessao.userId))
                .orderBy(asc(member.createdAt))
                .limit(1)

          const escolhida = ultima[0]?.organizacaoId ?? primeira[0]?.organizacaoId ?? null
          return {
            data: { ...sessao, activeOrganizationId: escolhida },
          }
        },
        // Registro de acesso por seis meses (Marco Civil, art. 15) e a faxina do
        // que já expirou. Nenhum dos dois impede a entrada se falhar.
        after: async (sessao) => {
          await registrarAcesso({
            usuarioId: sessao.userId,
            ip: sessao.ipAddress,
            navegador: sessao.userAgent,
          })
          await limparExpirados()
        },
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
    // Cache curto em cookie assinado: tira uma ida ao banco de cada navegação
    // sem atrasar demais a revogação de sessão.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  rateLimit: {
    enabled: true,
    storage: 'database',
    window: 60,
    max: 60,
    customRules: {
      '/sign-in/email': { window: 60, max: 5 },
      '/sign-up/email': { window: 300, max: 3 },
      '/forget-password': { window: 300, max: 3 },
      '/reset-password': { window: 300, max: 5 },
      '/send-verification-email': { window: 300, max: 3 },
    },
  },

  plugins: [
    pluginOrganizacao({
      allowUserToCreateOrganization: true,
      organizationLimit: 5,
      creatorRole: 'owner',
      membershipLimit: 25,
      invitationExpiresIn: 60 * 60 * 24 * 7,
      sendInvitationEmail: async (dados) => {
        const url = `${urlBase}/convite/${dados.id}`
        await enviarConviteDeMembro(
          dados.email,
          dados.organization.name,
          dados.inviter.user.name || dados.inviter.user.email,
          url,
        )
      },
      /*
       * Registro de atividade da EQUIPE (lib/registro-de-equipe.ts). O resto do
       * registro é do gatilho do banco; membro e convite são tabelas deste
       * plugin, fora do escopo, e por isso entram por aqui.
       *
       * Remover membro e mudar papel não dizem QUEM agiu — só quem sofreu a
       * ação. Quem agiu é o dono da sessão desta requisição.
       */
      organizationHooks: {
        /*
         * A cascata do banco apaga tudo da organização — menos as imagens, que
         * moram no Blob, fora do banco. Sem isto, a logo e as fotos de uma
         * produtora excluída ficariam públicas para sempre.
         */
        afterDeleteOrganization: async ({ organization: org }) => {
          await apagarImagensDaOrganizacao(org.id)
        },
        afterCreateInvitation: async ({ invitation: convite, inviter, organization: org }) => {
          await registrarNaEquipe({
            organizacaoId: org.id,
            usuarioId: inviter.id,
            tabela: 'invitation',
            registroId: convite.id,
            acao: 'criou',
            rotulo: convite.email,
            depois: { role: convite.role },
          })
        },
        afterCancelInvitation: async ({ invitation: convite, cancelledBy, organization: org }) => {
          await registrarNaEquipe({
            organizacaoId: org.id,
            usuarioId: cancelledBy.id,
            tabela: 'invitation',
            registroId: convite.id,
            acao: 'excluiu',
            rotulo: convite.email,
            antes: { role: convite.role },
          })
        },
        afterAcceptInvitation: async ({ member: membro, user: usuario, organization: org }) => {
          await registrarNaEquipe({
            organizacaoId: org.id,
            usuarioId: usuario.id,
            tabela: 'member',
            registroId: membro.id,
            acao: 'criou',
            rotulo: usuario.name || usuario.email,
            depois: { role: membro.role },
          })
        },
        afterRemoveMember: async ({ member: membro, user: usuario, organization: org }) => {
          await esquecerAcessos(org.id, membro.userId)
          await registrarNaEquipe({
            organizacaoId: org.id,
            usuarioId: await quemAgiu(),
            tabela: 'member',
            registroId: membro.id,
            acao: 'excluiu',
            rotulo: usuario.name || usuario.email,
            antes: { role: membro.role },
          })
        },
        afterUpdateMemberRole: async ({ member: membro, previousRole, user: usuario, organization: org }) => {
          await registrarNaEquipe({
            organizacaoId: org.id,
            usuarioId: await quemAgiu(),
            tabela: 'member',
            registroId: membro.id,
            acao: 'alterou',
            rotulo: usuario.name || usuario.email,
            antes: { role: previousRole },
            depois: { role: membro.role },
          })
        },
      },
    }),
    // nextCookies precisa ser o último.
    nextCookies(),
  ],
})

export type Sessao = typeof auth.$Infer.Session

/**
 * Dono da sessão da requisição em curso, para os ganchos que não recebem quem
 * agiu. Fora de requisição (script), ou sem sessão, devolve null.
 */
async function quemAgiu(): Promise<string | null> {
  try {
    const sessao = await auth.api.getSession({ headers: await headers() })
    return sessao?.user.id ?? null
  } catch {
    return null
  }
}
