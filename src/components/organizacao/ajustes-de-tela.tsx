'use client'

import { useState } from 'react'
import { Painel } from '@/components/ui/basicos'
import { Interruptor } from '@/components/ui/interruptor'
import { useAvisos } from '@/components/ui/avisos'
import { mensagemDoErro, substituir } from '@/lib/http'
import {
  NOMES_DE_AJUSTE,
  ROTULO_AJUSTE,
  type AjustesDeTela,
  type NomeDeAjuste,
} from '@/modules/organizacao/schema'

/**
 * Quais telas esta organização vê (Configurações).
 *
 * É a resposta à queixa que abriu este trabalho: um produtor de uma festa por
 * mês recebia seis abas, oito colunas e três valores por linha — o sistema de
 * quem faz trinta. Aqui ele desliga o que não usa.
 *
 * Três decisões de interface, e as três vêm do mesmo lugar:
 *
 *  1. **Cada interruptor diz o que ESCONDE**, em texto, abaixo do título.
 *     Interruptor que não diz a consequência não se mexe, e o nosso tira abas
 *     inteiras de todo mundo da equipe.
 *  2. **"Planejar orçamento antes" vem primeiro e separado.** É o único que não
 *     esconde tela: ele muda quantos campos de dinheiro a linha de custo tem, e
 *     é o ajuste que resolve a maior parte da sensação de complexidade.
 *  3. **Salva no clique, sem botão Salvar.** Interruptor com botão de confirmar
 *     é duas ações para uma decisão. A gravação é otimista e reverte com aviso,
 *     como toda mutação do sistema.
 *
 * Nada aqui apaga dado. Desligar Divulgação guarda os posts; religar devolve a
 * aba como estava.
 */
export function AjustesDeTelaDaOrganizacao({
  inicial,
  podeEditar,
}: {
  inicial: AjustesDeTela
  podeEditar: boolean
}) {
  const avisos = useAvisos()
  const [ajustes, setAjustes] = useState(inicial)
  const [salvando, setSalvando] = useState<NomeDeAjuste | null>(null)

  async function alternar(nome: NomeDeAjuste, ligado: boolean) {
    const anteriores = ajustes
    const proximos = { ...ajustes, [nome]: ligado }
    setAjustes(proximos)
    setSalvando(nome)
    try {
      await substituir('/api/organizacao/ajustes', proximos)
      /*
       * `router.refresh()` não serve aqui, e isto é a parte que importa: os
       * ajustes descem pela casca e pelas rotas como prop de Server Component,
       * não por cache do TanStack Query. Esconder uma aba precisa de um
       * carregamento de verdade. É o mesmo raciocínio do `router.refresh()` ao
       * editar um evento — a regra nº 8 proíbe revalidar depois de editar
       * CÉLULA, e aqui a configuração da conta inteira mudou.
       */
      window.location.reload()
    } catch (erro) {
      setAjustes(anteriores)
      avisos.falhou('não consegui salvar esse ajuste', mensagemDoErro(erro))
    } finally {
      setSalvando(null)
    }
  }

  return (
    <Painel
      titulo="O que aparece na tela"
      apoio="Desligue o que você não usa. Nada é apagado — religar devolve a tela como estava."
    >
      <ul className="border-t border-linha">
        {NOMES_DE_AJUSTE.map((nome) => (
          <li
            key={nome}
            className="flex items-start justify-between gap-5 border-b border-linha-sutil px-6 py-4 last:border-0"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-tinta-forte">
                {ROTULO_AJUSTE[nome].titulo}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-tinta3">
                {ROTULO_AJUSTE[nome].consequencia}
              </span>
            </span>
            <Interruptor
              rotulo={ROTULO_AJUSTE[nome].titulo}
              ligado={ajustes[nome]}
              desabilitado={!podeEditar || salvando !== null}
              aoMudar={(ligado) => void alternar(nome, ligado)}
            />
          </li>
        ))}
      </ul>
    </Painel>
  )
}
