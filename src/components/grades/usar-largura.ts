'use client'

import { useEffect, useState } from 'react'

/**
 * True quando a tela é estreita (< md, 768px).
 *
 * Existe para as grades renderizarem SÓ um layout de cada vez — a tabela OU os
 * cartões, nunca os dois. A versão anterior escondia o layout inativo por CSS
 * (`md:hidden`), mas o escondido continuava montado: a grade de custos mantinha
 * ~50 componentes Radix vivos, metade invisível, e todo re-render reconciliava
 * os dois. Renderizar um só corta esse custo pela metade.
 *
 * **SSR-seguro por escolha:** no servidor e no primeiro render do cliente
 * devolve `false` (desktop), então a marcação hidratada bate com a do servidor
 * e não há aviso de hidratação. Num celular, o efeito corrige logo após montar
 * — um reflow, uma vez, não a cada troca de aba. A tela do evento é densa e
 * pensada primeiro para desktop (seção 9); o breve ajuste no celular é o preço
 * justo por não manter o dobro de componentes vivos o tempo todo.
 */
export function useEhCompacto(): boolean {
  const [compacto, setCompacto] = useState(false)

  useEffect(() => {
    const consulta = window.matchMedia('(max-width: 767px)')
    const aplicar = () => setCompacto(consulta.matches)
    aplicar()
    consulta.addEventListener('change', aplicar)
    return () => consulta.removeEventListener('change', aplicar)
  }, [])

  return compacto
}
