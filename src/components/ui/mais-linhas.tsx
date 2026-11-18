'use client'

import { useState } from 'react'
import { Botao } from './botao'

/**
 * Lista longa desenhada em lotes: as primeiras PASSO linhas, e "Mostrar mais"
 * para as seguintes.
 *
 * Não é virtualização, de propósito. Virtualizar pede biblioteca, quebra o
 * `sticky` do cabeçalho e a busca do navegador (Ctrl+F não acha o que não está
 * no DOM), e o volume real não pede: uma produtora grande tem ~300 festas, e o
 * React desenha isso. O que pesa é desenhar TUDO de uma vez quando a lista
 * passa de algumas centenas — o lote corta esse primeiro quadro. Somas e
 * contagens continuam sobre a lista inteira: só o desenho é parcial.
 */
const PASSO = 120

export function useMaisLinhas<T>(lista: ReadonlyArray<T>): {
  visiveis: ReadonlyArray<T>
  restantes: number
  mostrarMais: () => void
} {
  const [limite, setLimite] = useState(PASSO)
  return {
    visiveis: lista.length > limite ? lista.slice(0, limite) : lista,
    restantes: Math.max(0, lista.length - limite),
    mostrarMais: () => setLimite((atual) => atual + PASSO),
  }
}

export function BotaoMaisLinhas({ restantes, aoClicar }: { restantes: number; aoClicar: () => void }) {
  if (restantes <= 0) return null
  return (
    <div className="flex justify-center border-t border-linha px-4 py-3">
      <Botao variante="secundario" tamanho="sm" onClick={aoClicar}>
        Mostrar mais {Math.min(restantes, PASSO)} de {restantes}
      </Botao>
    </div>
  )
}
