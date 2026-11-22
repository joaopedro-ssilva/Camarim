/**
 * Auditoria de layout: abre o sistema num Chrome sem janela, em várias larguras,
 * e mede o que captura de tela não prova (DESAFIOS.md 1.47):
 *
 *  - texto sobreposto a texto ou a controle (o bug do print do Daniel);
 *  - texto cortado sem reticências, e texto que vaza da própria caixa;
 *  - rolagem lateral da página e conteúdo fora da janela;
 *  - linha de tabela com número de colunas diferente do cabeçalho (a coluna
 *    fantasma do rodapé de receitas);
 *  - erro de JavaScript no console.
 *
 * Percorre todas as telas, cada aba do evento nos modos Pastas e Lista, e passa
 * o mouse em cada linha de grade — é no hover que as ações de linha aparecem, e
 * foi ali que o bug morava. No fim, uma passada com TOQUE emulado (tablet e
 * notebook com tela de toque): ação de linha tem de estar à vista sem hover.
 *
 * Uso (com o build no ar: `npm run build && npm run start`, e o seed aplicado):
 *   npm run auditar:layout
 *   AUDITAR_LARGURAS=1280x720,1366x768 npm run auditar:layout
 *
 * Sem dependência: WebSocket e fetch são do próprio Node (22+). O Chrome vem de
 * CHROME_PATH ou dos caminhos de costume. Sai com código 1 se achar algo.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.env.AUDITAR_URL ?? 'http://localhost:3000'
const EMAIL = process.env.AUDITAR_EMAIL ?? 'demo@camarim.local'
const SENHA = process.env.AUDITAR_SENHA ?? 'camarim123'
const LARGURAS = (process.env.AUDITAR_LARGURAS ?? '390x844,820x1180,1024x768,1280x720,1366x768,1536x864,1920x1080')
  .split(',')
  .map((par) => {
    const [w, h] = par.split('x').map(Number)
    return { w, h }
  })
const PORTA = 9300 + Math.floor(Math.random() * 500)

function acharChrome() {
  const candidatos = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean)
  const achado = candidatos.find((caminho) => existsSync(caminho))
  if (!achado) throw new Error('Chrome não encontrado. Defina CHROME_PATH.')
  return achado
}

const perfil = mkdtempSync(join(tmpdir(), 'auditoria-'))
const chrome = spawn(acharChrome(), [
  '--headless=new',
  `--remote-debugging-port=${PORTA}`,
  `--user-data-dir=${perfil}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  ...(process.platform === 'linux' ? ['--no-sandbox'] : []),
  'about:blank',
])

const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function conectar() {
  for (let tentativa = 0; tentativa < 100; tentativa++) {
    try {
      const resposta = await fetch(`http://127.0.0.1:${PORTA}/json/version`)
      if (resposta.ok) return (await resposta.json()).webSocketDebuggerUrl
    } catch {}
    await pausa(200)
  }
  throw new Error('o Chrome não abriu a porta de depuração')
}

const ws = new WebSocket(await conectar())
await new Promise((ok) => ws.addEventListener('open', ok, { once: true }))
let proximo = 1
const pendentes = new Map()
const erros = []
ws.addEventListener('message', (mensagem) => {
  const m = JSON.parse(mensagem.data)
  if (m.id && pendentes.has(m.id)) {
    const { ok, falha } = pendentes.get(m.id)
    pendentes.delete(m.id)
    if (m.error) falha(new Error(JSON.stringify(m.error)))
    else ok(m.result)
  } else if (m.method === 'Runtime.exceptionThrown') {
    erros.push(m.params.exceptionDetails?.exception?.description ?? 'exceção sem descrição')
  } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
    erros.push(JSON.stringify(m.params.args).slice(0, 200))
  }
})
const cdp = (method, params = {}, sessionId) =>
  new Promise((ok, falha) => {
    const id = proximo++
    pendentes.set(id, { ok, falha })
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })
const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await cdp('Target.attachToTarget', { targetId, flatten: true })
const em = (method, params) => cdp(method, params, sessionId)
await em('Page.enable')
await em('Runtime.enable')
await em('Network.enable')

const AJUDA = `
window.__achar = (sel, texto) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null || getComputedStyle(e).position === 'fixed').find((e) => (e.textContent || '').replace(/\\s+/g, ' ').trim().includes(texto));
window.__digitar = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) };
`
async function avaliar(expressao) {
  const r = await em('Runtime.evaluate', { expression: AJUDA + expressao, returnByValue: true, awaitPromise: true })
  if (r.exceptionDetails) throw new Error('avaliar: ' + JSON.stringify(r.exceptionDetails).slice(0, 300))
  return r.result.value
}
async function clicar(expressao) {
  const caixa = await avaliar(`(() => { const e = ${expressao}; if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
  if (!caixa) return false
  for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
    await em('Input.dispatchMouseEvent', { type, x: caixa.x, y: caixa.y, button: 'left', clickCount: 1 })
  }
  await pausa(350)
  return true
}
async function ir(caminho) {
  await em('Page.navigate', { url: BASE + caminho })
  await pausa(1400)
}
async function esperar(expressao, ms = 15000) {
  for (let t = 0; t < ms; t += 250) {
    if (await avaliar(expressao)) return true
    await pausa(250)
  }
  return false
}

/** A varredura, dentro da página. `dentro`: seletor para restringir (a linha em hover). */
const VARREDURA = `(dentro) => {
  const raiz = dentro ? document.querySelector(dentro) : document.body
  if (!raiz) return null
  const visivel = (el) => {
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.1) return false
      if (e.getAttribute('aria-hidden') === 'true' || e.classList.contains('sr-only')) return false
    }
    return true
  }
  const recorte = (el, r) => {
    let { left, top, right, bottom } = r
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e)
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const c = e.getBoundingClientRect()
        if (cs.overflowX !== 'visible') { left = Math.max(left, c.left); right = Math.min(right, c.right) }
        if (cs.overflowY !== 'visible') { top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom) }
      }
    }
    return { left, top, right, bottom }
  }
  const textos = (el) => {
    const out = []
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue
      const rg = document.createRange(); rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) if (r.width > 1 && r.height > 1) out.push(r)
    }
    return out
  }
  const nome = (el) => (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.tagName).replace(/\\s+/g, ' ').trim().slice(0, 40)
  // A CAMADA do elemento: dentro de algo fixo (barra de baixo, aviso) ou grudado (cabeçalho, coluna
  // da grade), ou no fluxo. Só se compara quem está na mesma camada: conteúdo que rola POR BAIXO da
  // barra fixa não é sobreposição, é rolagem.
  const fixo = (el) => { for (let e = el; e; e = e.parentElement) { const p = getComputedStyle(e).position; if (p === 'fixed' || p === 'sticky') return p } return '' }
  const itens = []
  for (const el of raiz.querySelectorAll('*')) {
    if (el instanceof SVGElement || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName)) continue
    const controle = ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A'].includes(el.tagName)
    const caixas = controle ? [el.getBoundingClientRect()] : textos(el)
    if (!caixas.length || !visivel(el)) continue
    const f = fixo(el)
    for (const r of caixas) {
      const v = recorte(el, r)
      if (v.right - v.left < 2 || v.bottom - v.top < 2 || v.bottom < 0 || v.top > innerHeight * 3) continue
      itens.push({ el, v, fixo: f })
    }
  }
  const sobrepostos = []
  for (let i = 0; i < itens.length; i++) for (let j = i + 1; j < itens.length; j++) {
    const a = itens[i], b = itens[j]
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el) || a.fixo !== b.fixo) continue
    const w = Math.min(a.v.right, b.v.right) - Math.max(a.v.left, b.v.left)
    const h = Math.min(a.v.bottom, b.v.bottom) - Math.max(a.v.top, b.v.top)
    if (w > 3 && h > 3) sobrepostos.push(nome(a.el) + ' × ' + nome(b.el))
  }
  const cortados = [], vazando = []
  for (const el of raiz.querySelectorAll('*')) {
    const ts = textos(el)
    if (!ts.length || !visivel(el)) continue
    const cs = getComputedStyle(el)
    const caixa = el.getBoundingClientRect()
    // Vaza: o TEXTO passa da caixa do elemento (não o ícone girado ao lado dele).
    const passa = ts.some((r) => r.right > caixa.right + 2 || r.left < caixa.left - 2)
    if (cs.overflowX !== 'visible') {
      if (el.scrollWidth > el.clientWidth + 2 && cs.textOverflow !== 'ellipsis') cortados.push(nome(el))
    } else if (passa && cs.display !== 'inline') vazando.push(nome(el))
  }
  const colunas = []
  for (const t of raiz.querySelectorAll('table')) {
    if (!t.offsetParent || !t.tHead?.rows[0]) continue
    const n = [...t.tHead.rows[0].cells].reduce((s, c) => s + (c.colSpan || 1), 0)
    for (const tr of t.rows) {
      const m = [...tr.cells].reduce((s, c) => s + (c.colSpan || 1), 0)
      if (m !== n) colunas.push((tr.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 30) + ' [' + m + ' de ' + n + ']')
    }
  }
  const fora = itens.filter((it) => it.v.right > innerWidth + 1 || it.v.left < -1).map((it) => nome(it.el))
  const doc = document.documentElement
  const unicos = (lista) => [...new Set(lista)].slice(0, 15)
  return {
    rolagemLateral: doc.scrollWidth > doc.clientWidth + 1 ? doc.scrollWidth - doc.clientWidth : 0,
    sobrepostos: unicos(sobrepostos), cortados: unicos(cortados), vazando: unicos(vazando),
    fora: unicos(fora), colunas: unicos(colunas),
  }
}`

const achados = []
function anotar(tela, resultado) {
  if (!resultado) return
  const tipos = ['sobrepostos', 'cortados', 'vazando', 'fora', 'colunas']
  if (resultado.rolagemLateral) achados.push(`${tela} · rolagem lateral de ${resultado.rolagemLateral}px`)
  for (const tipo of tipos) for (const item of resultado[tipo]) achados.push(`${tela} · ${tipo}: ${item}`)
}
async function auditar(tela, dentro = null) {
  anotar(tela, await avaliar(`(${VARREDURA})(${JSON.stringify(dentro)})`))
}
async function auditarLinhas(tela) {
  const linhas = await avaliar(`[...document.querySelectorAll('table.grade-densa tbody tr')].filter((tr) => tr.offsetParent).map((tr, i) => { tr.dataset.auditoria = 'l' + i; return i }).slice(0, 6)`)
  for (const i of linhas) {
    const ponto = await avaliar(`(() => { const tr = document.querySelector('[data-auditoria="l${i}"]'); tr.scrollIntoView({ block: 'center' }); const r = tr.getBoundingClientRect(); return { x: Math.min(r.right - 40, innerWidth - 20), y: r.top + r.height / 2 } })()`)
    await em('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ponto.x, y: ponto.y })
    await pausa(200)
    await auditar(`${tela} · linha ${i} com o mouse`, `[data-auditoria="l${i}"]`)
  }
  await em('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 })
}

const largura = async ({ w, h }) =>
  em('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 })

try {
  /*
   * Telas públicas primeiro, em todas as larguras; depois entra UMA vez e
   * percorre o app. Entrar de novo a cada largura esbarrava no limite de
   * tentativas de login do Better Auth na sexta largura.
   */
  await em('Network.clearBrowserCookies')
  for (const tamanho of LARGURAS) {
    await largura(tamanho)
    for (const rota of ['/', '/entrar', '/cadastrar', '/recuperar-senha']) {
      await ir(rota)
      await auditar(`${tamanho.w}x${tamanho.h} ${rota}`)
    }
  }

  await largura(LARGURAS[0])
  await ir('/entrar')
  await avaliar(`__digitar(document.querySelector('input[type=email]'), ${JSON.stringify(EMAIL)}); __digitar(document.querySelector('input[type=password]'), ${JSON.stringify(SENHA)})`)
  await clicar(`document.querySelector('form button[type=submit]')`)
  if (!(await esperar(`location.pathname === '/dashboard'`))) throw new Error('não consegui entrar com ' + EMAIL)
  const eventos = await avaliar(`(async () => (await (await fetch('/api/eventos')).json()).map((e) => e.id))()`)

  for (const tamanho of LARGURAS) {
    await largura(tamanho)
    const tam = `${tamanho.w}x${tamanho.h}`

    for (const rota of ['/dashboard', '/eventos', '/a-pagar', '/comparativo', '/mensal', '/estoque', '/cadastros/pessoas', '/cadastros/categorias', '/cadastros/locais', '/cadastros/canais', '/configuracoes', '/configuracoes/atividade']) {
      await ir(rota)
      await auditar(`${tam} ${rota}`)
      if (rota === '/eventos' && (await clicar(`__achar('[role=radio]', 'Tabela')`))) {
        await auditar(`${tam} /eventos (tabela)`)
        await auditarLinhas(`${tam} /eventos (tabela)`)
        await clicar(`__achar('[role=radio]', 'Cartaz')`)
      }
      if (rota === '/configuracoes') {
        const abasDaTela = await avaliar(`[...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim())`)
        for (const aba of abasDaTela.slice(1)) {
          await clicar(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(aba)})`)
          await auditar(`${tam} /configuracoes · ${aba}`)
        }
      }
    }

    for (const id of eventos.slice(0, 2)) {
      await ir(`/eventos/${id}`)
      const abas = await avaliar(`[...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim().replace(/\\d+$/, '').trim())`)
      for (const aba of abas) {
        await clicar(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim().startsWith(${JSON.stringify(aba)}))`)
        await auditar(`${tam} evento · ${aba}`)
        await auditarLinhas(`${tam} evento · ${aba}`)
        if (await clicar(`__achar('[role=radio]', 'Lista')`)) {
          await auditar(`${tam} evento · ${aba} (lista)`)
          await auditarLinhas(`${tam} evento · ${aba} (lista)`)
          await clicar(`__achar('[role=radio]', 'Por categoria')`)
        }
      }
    }
    console.log(`✓ ${tam}`)
  }

  /*
   * Toque. Num aparelho sem mouse não há hover, e a ação de linha que nasce
   * `opacity-0` e acende no hover sumiria para sempre — a regra única do
   * globals.css (`@media (hover: none)`) promete que ela fica à vista. Aqui se
   * cobra a promessa: com toque e `hover: none` emulados, nenhum botão de linha
   * de grade pode estar invisível, e a varredura de sobreposição roda de novo
   * (ação sempre à vista ocupa espaço que o hover só ocupava às vezes).
   */
  await em('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await em('Emulation.setEmulatedMedia', {
    features: [
      { name: 'hover', value: 'none' },
      { name: 'pointer', value: 'coarse' },
    ],
  })
  for (const tamanho of LARGURAS.filter(({ w }) => w >= 700 && w <= 1366)) {
    await largura(tamanho)
    const tam = `${tamanho.w}x${tamanho.h} toque`
    for (const id of eventos.slice(0, 1)) {
      await ir(`/eventos/${id}`)
      const abas = await avaliar(`[...document.querySelectorAll('[role=tab]')].map((t) => t.textContent.trim().replace(/\\d+$/, '').trim())`)
      for (const aba of abas) {
        await avaliar(`[...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim().startsWith(${JSON.stringify(aba)}))?.click(); 0`)
        await pausa(400)
        const escondidas = await avaliar(`[...document.querySelectorAll('table.grade-densa tbody tr button')]
          .filter((b) => b.offsetParent && !b.disabled && b.getAttribute('aria-hidden') !== 'true')
          .filter((b) => { for (let e = b; e && e !== document.body; e = e.parentElement) { if (parseFloat(getComputedStyle(e).opacity) < 0.5) return true } return false })
          .map((b) => (b.getAttribute('aria-label') || b.textContent || 'botão').trim().slice(0, 30))`)
        for (const nome of [...new Set(escondidas)].slice(0, 5)) {
          achados.push(`${tam} evento · ${aba} · ação de linha invisível no toque: ${nome}`)
        }
        await auditar(`${tam} evento · ${aba}`)
      }
    }
    console.log(`✓ ${tam}`)
  }
} finally {
  ws.close()
  chrome.kill()
  try {
    rmSync(perfil, { recursive: true, force: true })
  } catch {}
}

const todos = [...new Set(achados), ...[...new Set(erros)].map((erro) => `console: ${erro}`)]
if (process.env.AUDITAR_SAIDA) writeFileSync(process.env.AUDITAR_SAIDA, JSON.stringify(todos, null, 1))
if (todos.length > 0) {
  console.error(`\n${todos.length} achado(s):\n` + todos.map((achado) => `  - ${achado}`).join('\n'))
  process.exit(1)
}
console.log('\nNenhum problema de layout.')
process.exit(0)
