'use client'

import { useMemo, useState } from 'react'
import { Modal } from './modal'
import { Tecla, useAtalho, useAtalhosRegistrados } from './atalho'

/**
 * A lista de atalhos, aberta com "?".
 *
 * O conteúdo é gerado a partir do que está registrado AGORA, então mostra só o
 * que funciona na tela atual. Uma lista escrita à mão ficaria desatualizada na
 * primeira tela nova — esta não tem como.
 */
export function PainelDeAtalhos() {
  const [aberto, setAberto] = useState(false)
  const registrados = useAtalhosRegistrados()

  useAtalho('?', () => setAberto((atual) => !atual), {
    descricao: 'Mostrar atalhos',
    grupo: 'em qualquer lugar',
    ativo: registrados.length > 0,
  })

  const porGrupo = useMemo(() => {
    const mapa = new Map<string, typeof registrados>()
    for (const atalho of registrados) {
      mapa.set(atalho.grupo, [...(mapa.get(atalho.grupo) ?? []), atalho])
    }
    return [...mapa.entries()]
  }, [registrados])

  if (registrados.length === 0) return null

  return (
    <Modal
      aberto={aberto}
      aoFechar={setAberto}
      titulo="atalhos"
      descricao="funcionam quando o foco não está num campo de texto"
      largura="estreito"
    >
      <div className="flex flex-col gap-4">
        {porGrupo.map(([grupo, atalhos]) => (
          <section key={grupo}>
            <p className="mb-1.5 text-xs text-tinta3">{grupo}</p>
            <ul className="flex flex-col">
              {atalhos.map((atalho) => (
                <li
                  key={`${grupo}-${atalho.tecla}-${atalho.descricao}`}
                  className="flex items-center justify-between gap-4 border-b border-linha-sutil py-1.5 last:border-0"
                >
                  <span className="text-sm text-tinta2">{atalho.descricao}</span>
                  <Tecla>{atalho.tecla === '?' ? '?' : atalho.tecla.toUpperCase()}</Tecla>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
