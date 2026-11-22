import { asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { member, organization } from '@/db/schema'
import { ehPapelValido, type Papel } from './papeis'

export interface OrganizacaoDaPessoa {
  id: string
  nome: string
  papel: Papel
}

/**
 * As organizações de que a pessoa é membro, com o papel em cada uma — para o
 * seletor da casca dizer "Dono" numa e "Visualizador" noutra antes da troca.
 *
 * Uma consulta só, nas tabelas do Better Auth (fora do RLS, como em
 * lib/tenant.ts). Antes vinha do `useListOrganizations` no navegador: uma ida a
 * mais depois da página pronta, e sem o papel.
 */
export async function minhasOrganizacoes(usuarioId: string): Promise<OrganizacaoDaPessoa[]> {
  const linhas = await db
    .select({ id: organization.id, nome: organization.name, papel: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, usuarioId))
    .orderBy(asc(organization.name))
  return linhas.map((linha) => ({
    id: linha.id,
    nome: linha.nome,
    papel: ehPapelValido(linha.papel) ? linha.papel : 'member',
  }))
}
