/**
 * E-mail transacional. Sem RESEND_API_KEY o e-mail vai para o console — dá para
 * desenvolver o fluxo inteiro de verificação e convite sem conta na Resend.
 *
 * Os três e-mails do MVP: verificação de conta, recuperação de senha e convite
 * de membro. Nada de marketing, nada de newsletter.
 */
import { Resend } from 'resend'
import { NOME_DO_PRODUTO } from '@/lib/marca'

const chave = process.env.RESEND_API_KEY
const remetente = process.env.EMAIL_REMETENTE ?? 'Camarim <onboarding@resend.dev>'

const resend = chave ? new Resend(chave) : null

interface Email {
  para: string
  assunto: string
  html: string
  texto: string
}

async function enviar({ para, assunto, html, texto }: Email): Promise<void> {
  if (!resend) {
    console.info(
      `\n--- e-mail não enviado (RESEND_API_KEY vazia) ---\npara: ${para}\nassunto: ${assunto}\n\n${texto}\n---\n`,
    )
    return
  }
  const { error } = await resend.emails.send({
    from: remetente,
    to: para,
    subject: assunto,
    html,
    text: texto,
  })
  if (error) {
    // Não derruba o fluxo de cadastro por falha de e-mail; o Sentry registra.
    console.error('falha ao enviar e-mail', { para, assunto, error })
    throw new Error(`falha ao enviar e-mail: ${error.message}`)
  }
}

/**
 * Texto de quem usa o sistema (nome da produtora, nome da pessoa) entra no HTML
 * escapado. Sem isso, uma produtora chamada `<a href=...>` punha um link falso
 * dentro de um e-mail que sai do NOSSO domínio — phishing com a nossa assinatura.
 */
export function escapar(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * A assinatura da marca no topo do e-mail (kit em `docs/marca/kit`, versão
 * Coxia — o fundo do e-mail é claro, e verde sobre claro o kit proíbe).
 *
 * PNG e não SVG: o Gmail não mostra SVG. URL absoluta do próprio sistema
 * (`public/marca-email.png`), porque e-mail não tem "endereço relativo". Em
 * desenvolvimento, sem endereço público, a imagem não carrega na caixa de
 * entrada — o `alt` cobre.
 */
function cabecalhoDaMarca(): string {
  const base = (process.env.BETTER_AUTH_URL ?? 'http://localhost:3000').replace(/\/+$/, '')
  return `<tr><td style="padding-bottom:28px"><img src="${escapar(base)}/marca-email.png" width="140" height="22" alt="${escapar(NOME_DO_PRODUTO)}" style="display:block;border:0;height:22px;width:140px"></td></tr>`
}

/**
 * Layout único para os três e-mails. HTML de e-mail é território hostil:
 * tabela, estilo inline e nada de flexbox.
 */
function layout(titulo: string, corpo: string, acao?: { texto: string; url: string }): string {
  const url = acao ? escapar(acao.url) : ''
  // Botão em Coxia com texto Papel, as cores do kit para fundo claro.
  const botao = acao
    ? `<tr><td style="padding:24px 0 8px">
         <a href="${url}" style="display:inline-block;background:#111310;color:#f2f0e9;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:15px">${acao.texto}</a>
       </td></tr>
       <tr><td style="color:#78716c;font-size:13px;line-height:1.6">Ou copie este endereço:<br><span style="word-break:break-all">${url}</span></td></tr>`
    : ''
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#fafaf9;font-family:-apple-system,Segoe UI,Roboto,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="100%" style="max-width:480px" cellpadding="0" cellspacing="0">
        ${cabecalhoDaMarca()}
        <tr><td style="font-size:20px;font-weight:600;color:#0c0a09;padding-bottom:12px">${titulo}</td></tr>
        <tr><td style="font-size:15px;line-height:1.6;color:#44403c">${corpo}</td></tr>
        ${botao}
        <tr><td style="padding-top:28px;font-size:12px;color:#a8a29e">Se você não esperava este e-mail, pode ignorar.</td></tr>
      </table>
    </td></tr></table></body></html>`
}

export async function enviarVerificacaoDeConta(para: string, url: string): Promise<void> {
  await enviar({
    para,
    assunto: 'Confirme seu e-mail',
    html: layout('Confirme seu e-mail', 'Falta um clique para sua conta ficar pronta.', {
      texto: 'Confirmar e-mail',
      url,
    }),
    texto: `Confirme seu e-mail: ${url}`,
  })
}

/**
 * Troca de e-mail, passo 1: vai para o endereço ATUAL, que aprova. Quem tem só
 * a sessão aberta (um aparelho esquecido) não muda o login sem a caixa de entrada.
 */
export async function enviarAprovacaoDeTrocaDeEmail(
  para: string,
  novoEmail: string,
  url: string,
): Promise<void> {
  await enviar({
    para,
    assunto: 'Aprove a troca do seu e-mail',
    html: layout(
      'Trocar o e-mail da sua conta',
      `Pediram para o seu login passar a ser <strong>${escapar(novoEmail)}</strong>. Se foi você, aprove; depois, confirme no endereço novo.`,
      { texto: 'Aprovar a troca', url },
    ),
    texto: `Aprove a troca do e-mail da sua conta para ${novoEmail}: ${url}`,
  })
}

/** Troca de e-mail, passo 2: vai para o endereço NOVO, que confirma ser da pessoa. */
export async function enviarConfirmacaoDoNovoEmail(para: string, url: string): Promise<void> {
  await enviar({
    para,
    assunto: 'Confirme o seu e-mail novo',
    html: layout(
      'Confirme o seu e-mail novo',
      'Falta um clique para este endereço passar a ser o seu login.',
      { texto: 'Confirmar e-mail', url },
    ),
    texto: `Confirme o seu e-mail novo: ${url}`,
  })
}

export async function enviarRecuperacaoDeSenha(para: string, url: string): Promise<void> {
  await enviar({
    para,
    assunto: 'Redefinir sua senha',
    html: layout(
      'Redefinir sua senha',
      'O link vale por uma hora. Depois disso, é só pedir outro.',
      { texto: 'Criar nova senha', url },
    ),
    texto: `Redefina sua senha: ${url}`,
  })
}

export async function enviarConviteDeMembro(
  para: string,
  organizacao: string,
  quemConvidou: string,
  url: string,
): Promise<void> {
  await enviar({
    para,
    assunto: `${quemConvidou} convidou você para ${organizacao}`,
    html: layout(
      `Convite para ${escapar(organizacao)}`,
      `${escapar(quemConvidou)} quer você na equipe de <strong>${escapar(organizacao)}</strong>.`,
      { texto: 'Aceitar convite', url },
    ),
    texto: `${quemConvidou} convidou você para ${organizacao}: ${url}`,
  })
}
