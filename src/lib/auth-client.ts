'use client'

/**
 * Cliente do Better Auth para o navegador.
 *
 * O plugin `organization` precisa estar declarado dos DOIS lados: sem ele aqui,
 * `authClient.organization.*` não existe e o erro só aparece em runtime.
 */
import { organizationClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'

// No navegador, a API de autenticação é a da PRÓPRIA página. `NEXT_PUBLIC_APP_URL` é gravada
// no JavaScript na hora do build: com o domínio novo (appcamarim.com.br), o build antigo ainda
// mandava o login para camarim-demo.vercel.app, que redireciona, e o navegador barrava por CORS.
// A variável só vale no servidor, onde não há `window`.
export const authClient = createAuthClient({
  baseURL:
    typeof window === 'undefined'
      ? (process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000')
      : window.location.origin,
  plugins: [organizationClient()],
})

export const { signIn, signUp, signOut, useSession, requestPasswordReset, resetPassword } =
  authClient

/** O que importa do erro do Better Auth para escolher a frase. */
type ErroDeAuth = { code?: string; status?: number } | null | undefined

/**
 * O Better Auth devolve erro no formato { error: { message, code, status } } em
 * vez de lançar. Esta função traduz para a frase que a tela mostra — em
 * português, caixa baixa, dizendo o que fazer.
 *
 * Recebe o ERRO inteiro, não só o código: o limite de tentativas responde 429
 * SEM código (só uma mensagem em inglês), e quem bateu nele lia "não consegui
 * entrar; tente de novo" — exatamente o que não devia fazer.
 */
export function mensagemDeAuth(erro: ErroDeAuth, padrao: string): string {
  if (erro?.status === 429) return 'muitas tentativas seguidas; espere um minuto e tente de novo'
  const codigo = erro?.code
  if (!codigo) return padrao
  const traducoes: Record<string, string> = {
    INVALID_EMAIL_OR_PASSWORD: 'e-mail ou senha não conferem',
    USER_ALREADY_EXISTS: 'já existe uma conta com este e-mail',
    EMAIL_NOT_VERIFIED: 'confirme seu e-mail antes de entrar; reenviamos o link',
    PASSWORD_TOO_SHORT: 'a senha precisa ter pelo menos 8 caracteres',
    PASSWORD_TOO_LONG: 'a senha pode ter no máximo 128 caracteres',
    INVALID_PASSWORD: 'a senha atual não confere',
    CREDENTIAL_ACCOUNT_NOT_FOUND: 'esta conta não entra com senha',
    INVALID_TOKEN: 'este link expirou; peça outro',
    TOO_MANY_REQUESTS: 'muitas tentativas seguidas; espere um minuto',
    NOME_INVALIDO: 'o nome precisa ter entre 1 e 80 caracteres',
  }
  return traducoes[codigo] ?? padrao
}
