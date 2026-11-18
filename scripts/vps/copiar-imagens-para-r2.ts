/**
 * Copia para o R2 as imagens que ainda estão no Vercel Blob e troca a URL no
 * banco (docs/DEPLOY-VPS.md, Fase C). Idempotente: rodar de novo só pega o que
 * ainda aponta para o Blob.
 *
 * Roda na VPS, dentro da imagem do migrar (tem tsx, pg e aws4fetch):
 *   docker compose -f compose.vps.yml --env-file .env.vps run --rm migrar \
 *     npx tsx scripts/vps/copiar-imagens-para-r2.ts
 *
 * Conecta como DONO (DATABASE_URL_ADMIN): lê e grava em todas as organizações
 * sem passar pelo RLS. Sem contexto de organização, o gatilho do registro de
 * atividade não anota a troca (auditoria.sql) — é infraestrutura, não ação de
 * ninguém.
 *
 * O Blob é público: baixar não precisa de credencial. A imagem antiga fica no
 * Blob até a Vercel ser desligada.
 */
import { AwsClient } from 'aws4fetch'
import { Pool } from 'pg'

const exigir = (nome: string): string => {
  const valor = process.env[nome]
  if (!valor) throw new Error(`${nome} não definida`)
  return valor.replace(/\/+$/, '')
}

const banco = new Pool({ connectionString: exigir('DATABASE_URL_ADMIN') })
const endpoint = exigir('R2_ENDPOINT')
const bucket = exigir('R2_BUCKET_IMAGENS')
const publica = exigir('R2_URL_PUBLICA')
const r2 = new AwsClient({
  accessKeyId: exigir('R2_CHAVE_ID'),
  secretAccessKey: exigir('R2_CHAVE_SECRETA'),
  service: 's3',
  region: 'auto',
})

const DO_BLOB = '%.blob.vercel-storage.com/%'

async function copiar(urlAntiga: string): Promise<string> {
  const caminho = new URL(urlAntiga).pathname.replace(/^\/+/, '')
  if (!/^organizacoes\/[0-9a-f-]{36}\/(logo|capa)\/[0-9a-f-]{36}\.webp$/.test(caminho)) {
    throw new Error(`caminho inesperado, não copio: ${caminho}`)
  }
  const resposta = await fetch(urlAntiga)
  if (!resposta.ok) throw new Error(`Blob respondeu ${resposta.status} para ${urlAntiga}`)
  const conteudo = new Uint8Array(await resposta.arrayBuffer())
  const envio = await r2.fetch(`${endpoint}/${bucket}/${caminho}`, {
    method: 'PUT',
    body: conteudo,
    headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' },
  })
  if (!envio.ok) throw new Error(`R2 respondeu ${envio.status}: ${await envio.text()}`)
  return `${publica}/${caminho}`
}

const capas = await banco.query<{ id: string; capa_url: string }>(
  'select id, capa_url from evento where capa_url like $1',
  [DO_BLOB],
)
const logos = await banco.query<{ organizacao_id: string; logo_url: string }>(
  'select organizacao_id, logo_url from perfil_organizacao where logo_url like $1',
  [DO_BLOB],
)
console.log(`no Blob: ${capas.rowCount} foto(s) de cartaz, ${logos.rowCount} logo(s)`)

for (const linha of capas.rows) {
  const nova = await copiar(linha.capa_url)
  await banco.query('update evento set capa_url = $1 where id = $2', [nova, linha.id])
  console.log('cartaz →', nova)
}
for (const linha of logos.rows) {
  const nova = await copiar(linha.logo_url)
  await banco.query('update perfil_organizacao set logo_url = $1 where organizacao_id = $2', [
    nova,
    linha.organizacao_id,
  ])
  console.log('logo →', nova)
}

await banco.end()
console.log('✓ imagens no R2')
