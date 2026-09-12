/**
 * Chave do tema no armazenamento local.
 *
 * Vive em `lib/` e não junto do provedor por um motivo concreto: o
 * `app/layout.tsx` — Server Component — interpola esta constante no script
 * inline que aplica o tema antes da primeira pintura. Importá-la de um módulo
 * marcado com `'use client'` fazia o Next entregar ao servidor um stub que
 * lança ao ser convertido em texto, e o script inline saía com JavaScript
 * inválido: `Uncaught SyntaxError` em toda página, e o tema salvo ignorado.
 *
 * Constante compartilhada entre servidor e cliente mora em `lib/`. Módulo de
 * cliente exporta componente e hook, não valor que o servidor precisa ler.
 */
export const CHAVE_TEMA = 'camarim.tema'

export type Tema = 'escuro' | 'claro'
