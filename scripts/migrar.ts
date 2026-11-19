/**
 * Aplica as migrations versionadas do Drizzle e, em seguida, o SQL que o
 * Drizzle não gera: papéis, policies de RLS e constraints.
 *
 * `npm run db:migrate`
 *
 * ---------------------------------------------------------------------------
 * Por que existem duas URLs de banco
 * ---------------------------------------------------------------------------
 * RLS não vale para superusuário, e não vale para o dono da tabela a menos que
 * a tabela tenha FORCE ROW LEVEL SECURITY. O usuário padrão do container
 * postgres é superusuário: conectando com ele, as policies são decoração.
 *
 * Então:
 *   DATABASE_URL_ADMIN  dono das tabelas. Roda migration e DDL. Só em script.
 *   DATABASE_URL        papel da aplicação, sem BYPASSRLS e sem posse das
 *                       tabelas. É o que a aplicação usa, e é sobre ele que as
 *                       policies mordem.
 *
 * Quando as duas apontam para o mesmo usuário, a criação de papel é pulada e só
 * o FORCE ROW LEVEL SECURITY de rls.sql protege — o que NÃO basta no Neon: lá o
 * papel padrão (`neondb_owner`) não é superusuário mas tem BYPASSRLS, e FORCE
 * não vale para quem tem BYPASSRLS. Medido em 2026-09-15. No Neon, sempre as
 * duas URLs, com `camarim_app` na da aplicação.
 */
import './env'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'

const urlApp = process.env.DATABASE_URL as string
const urlAdmin = process.env.DATABASE_URL_ADMIN ?? urlApp

const usuarioApp = new URL(urlApp).username
const usuarioAdmin = new URL(urlAdmin).username
const senhaApp = decodeURIComponent(new URL(urlApp).password)

const ARQUIVOS_SQL = ['rls.sql', 'acesso.sql', 'constraints.sql', 'auditoria.sql']

const pool = new Pool({ connectionString: urlAdmin, max: 1, application_name: 'camarim-migrate' })

/** Identificador SQL. Nome de papel e de banco vêm da nossa própria env, mas
 *  concatenar string em DDL sem checar é como se aprende a não fazer. */
function identificador(valor: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_$]{0,62}$/.test(valor)) {
    throw new Error(`identificador SQL inválido: ${valor}`)
  }
  return `"${valor}"`
}

function literal(valor: string): string {
  return `'${valor.replace(/'/g, "''")}'`
}

/**
 * Cria o papel de aplicação e dá a ele exatamente o que precisa: ler e escrever
 * nas tabelas, nada de DDL. `alter default privileges` faz a concessão valer
 * para as tabelas que ainda vão ser criadas por migrations futuras.
 */
async function garantirPapelDeAplicacao(): Promise<void> {
  if (usuarioApp === usuarioAdmin) {
    console.log(`→ papel de aplicação e dono são o mesmo (${usuarioApp}); FORCE RLS cobre o caso`)
    return
  }
  if (!senhaApp) {
    throw new Error('DATABASE_URL precisa de senha quando o papel da aplicação é separado do dono')
  }

  const papel = identificador(usuarioApp)
  const banco = identificador(decodeURIComponent(new URL(urlAdmin).pathname.slice(1)))
  console.log(`→ garantindo papel de aplicação ${papel}`)

  const existente = await pool.query('select 1 from pg_roles where rolname = $1', [usuarioApp])
  const verbo = existente.rowCount === 0 ? 'create' : 'alter'
  await pool.query(`${verbo} role ${papel} login password ${literal(senhaApp)}`)

  // Só mexe no atributo que o papel TEM. No Neon o dono não é superusuário, e o
  // Postgres recusa até `nosuperuser` vindo de quem não é — mesmo para tirar.
  const atributos = await pool.query<{
    rolsuper: boolean
    rolbypassrls: boolean
    rolcreatedb: boolean
    rolcreaterole: boolean
  }>('select rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname = $1', [
    usuarioApp,
  ])
  const atual = atributos.rows[0]
  const retirar = [
    atual?.rolsuper && 'nosuperuser',
    atual?.rolbypassrls && 'nobypassrls',
    atual?.rolcreatedb && 'nocreatedb',
    atual?.rolcreaterole && 'nocreaterole',
  ].filter(Boolean)
  if (retirar.length > 0) {
    await pool.query(`alter role ${papel} ${retirar.join(' ')}`)
  }

  for (const comando of [
    `grant connect on database ${banco} to ${papel}`,
    `grant usage on schema public to ${papel}`,
    `grant select, insert, update, delete on all tables in schema public to ${papel}`,
    `grant usage, select on all sequences in schema public to ${papel}`,
    `alter default privileges in schema public grant select, insert, update, delete on tables to ${papel}`,
    `alter default privileges in schema public grant usage, select on sequences to ${papel}`,
  ]) {
    await pool.query(comando)
  }

  // O registro de atividade só se acrescenta (auditoria.sql). O grant geral
  // acima acabou de dar UPDATE e DELETE nele, então a revogação vem DEPOIS, a
  // cada migração. Sem ela, o RLS ainda negaria — mas segurança que depende de
  // uma camada só é a que este projeto já viu falhar (DESAFIOS.md 1.41).
  await pool.query(`revoke update, delete, truncate on public.registro_de_alteracao from ${papel}`)
  // Registro de acesso (Marco Civil): a aplicação grava e apaga o que passou de
  // seis meses, mas não reescreve um acesso.
  await pool.query(`revoke update, truncate on public.registro_de_acesso from ${papel}`)
}

async function principal(): Promise<void> {
  console.log(`→ conectando como '${usuarioAdmin}' para aplicar DDL`)
  await pool.query('create extension if not exists "pgcrypto"')

  console.log('→ aplicando migrations do Drizzle')
  const banco = drizzle(pool)
  await migrate(banco, { migrationsFolder: resolve(process.cwd(), 'src/db/migrations') })

  // rls.sql varre as tabelas existentes, então roda depois das migrations.
  for (const arquivo of ARQUIVOS_SQL) {
    const caminho = resolve(process.cwd(), 'src/db/sql', arquivo)
    console.log(`→ aplicando ${arquivo}`)
    await pool.query(readFileSync(caminho, 'utf8'))
  }

  await garantirPapelDeAplicacao()

  console.log('✓ banco atualizado')
}

try {
  await principal()
} catch (erro) {
  console.error('✗ falha ao migrar:', erro)
  process.exitCode = 1
} finally {
  await pool.end()
}
