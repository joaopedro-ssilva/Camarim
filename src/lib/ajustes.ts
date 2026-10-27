/**
 * Quais telas e campos uma organização vê. A FORMA dos ajustes, só.
 *
 * Mora em `lib/` pelo mesmo motivo de `CHAVE_TEMA` e de `NOME_DO_PRODUTO`:
 * `lib/tenant.ts` é a única porta do código para o tenant, já faz o join com
 * `perfil_organizacao` e já é deduplicado por `cache()`. Ler os ajustes ali
 * custa zero ida extra ao banco. Um segundo caminho custaria uma consulta por
 * tela e abriria a segunda fonte de verdade sobre a organização que a regra 4
 * da especificação existe para impedir — e `lib/` não pode importar módulo
 * (fronteira do ESLint), então a forma tem de estar deste lado.
 *
 * O que NÃO está aqui: como Configurações apresenta cada ajuste e o contrato
 * Zod de entrada. Isso é rótulo de domínio e mora no módulo, em
 * `modules/organizacao/schema.ts`, como manda a seção 6 do CLAUDE.md.
 *
 * Por que lista fixa e não sistema genérico de chaves de funcionalidade: são
 * oito telas e cerca de dez chaves possíveis. Testar as combinações de um
 * mecanismo genérico custa mais do que ele resolve. Aqui, ajuste novo entra em
 * `NOMES_DE_AJUSTE` e o typecheck cobra todo lugar que precisa saber dele.
 */

export const NOMES_DE_AJUSTE = [
  /** Previsto E valor final na linha de custo. Desligado, é um valor só. */
  'usarOrcamento',
  'mostrarContasAPagar',
  'mostrarDivulgacao',
  'mostrarVendasExternas',
  'mostrarPontoDeEquilibrio',
  'mostrarComparativo',
  'mostrarMensal',
  'mostrarPessoaNoCusto',
] as const

export type NomeDeAjuste = (typeof NOMES_DE_AJUSTE)[number]
export type AjustesDeTela = Record<NomeDeAjuste, boolean>

/**
 * Todo padrão é `true`, e isso é decisão, não preguiça: organização que já
 * existe não muda de comportamento ao migrar, e quem pular as perguntas
 * iniciais recebe o sistema de hoje inteiro. Simplificar é opt-in.
 */
export const AJUSTES_PADRAO: AjustesDeTela = {
  usarOrcamento: true,
  mostrarContasAPagar: true,
  mostrarDivulgacao: true,
  mostrarVendasExternas: true,
  mostrarPontoDeEquilibrio: true,
  mostrarComparativo: true,
  mostrarMensal: true,
  mostrarPessoaNoCusto: true,
}

/**
 * Os ajustes de uma linha de `perfil_organizacao`, com o padrão onde o banco
 * não disse nada.
 *
 * Percorre `NOMES_DE_AJUSTE` em vez de escrever os oito campos à mão: ajuste
 * novo chega aqui sozinho, e nenhum fica para trás por esquecimento — que é o
 * jeito mais fácil de uma tela sumir para sempre.
 */
export function ajustesDaLinha(
  linha: Partial<Record<NomeDeAjuste, boolean | null>> | null | undefined,
): AjustesDeTela {
  const ajustes = { ...AJUSTES_PADRAO }
  if (!linha) return ajustes
  for (const nome of NOMES_DE_AJUSTE) {
    ajustes[nome] = linha[nome] ?? AJUSTES_PADRAO[nome]
  }
  return ajustes
}
