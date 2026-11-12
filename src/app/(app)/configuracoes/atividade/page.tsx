import { notFound } from 'next/navigation'
import { CabecalhoDePagina, Rota, Voltar } from '@/components/layout/cabecalho'
import { RegistroDeAtividade } from '@/components/organizacao/registro-de-atividade'
import { podeExecutar } from '@/lib/papeis'
import { getContextoOrg } from '@/lib/tenant'
import * as servico from '@/modules/auditoria/service/auditoria.service'

export const runtime = 'nodejs'
export const metadata = { title: 'Registro de atividade' }

/**
 * Registro de atividade: quem mudou o quê, e quando. Só o dono vê.
 *
 * `notFound()` para quem não é dono, e não um aviso de permissão: para esse
 * papel a tela não existe, como acontece com as telas desligadas nos ajustes.
 * O service confere de novo — esta checagem é de interface, a dele é a de
 * segurança.
 */
export default async function PaginaDeAtividade() {
  const contexto = await getContextoOrg()
  if (!podeExecutar(contexto.papel, 'ver_atividade')) notFound()

  const [inicial, opcoes] = await Promise.all([servico.listar(), servico.opcoesDeFiltro()])

  return (
    <Rota>
      <CabecalhoDePagina
        voltar={<Voltar href="/configuracoes">Configurações</Voltar>}
        titulo="Registro de atividade"
        apoio="Quem criou, alterou ou excluiu o quê, e quando. Ninguém apaga este registro, nem o dono."
      />
      <RegistroDeAtividade inicial={inicial} opcoes={opcoes} timezone={contexto.timezone} />
    </Rota>
  )
}
