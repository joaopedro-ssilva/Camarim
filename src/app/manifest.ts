import type { MetadataRoute } from 'next'
import { DESCRITOR_DO_PRODUTO, NOME_DO_PRODUTO } from '@/lib/marca'

/**
 * Manifesto do app: é o que faz "Adicionar à tela de início", no celular, abrir
 * o sistema com o ícone da marca e sem a barra do navegador. Não é app offline
 * (fora do escopo, especificação seção 2): sem rede, nada abre.
 *
 * Os ícones vêm do kit (`docs/marca/kit/favicon`) e moram em `public/`, porque
 * o manifesto aponta para eles por URL. O de máscara tem a porta mais para
 * dentro: o Android recorta o ícone em círculo, gota ou quadrado.
 *
 * O fundo é o do app (noite), não a Coxia do kit: é a cor que aparece na
 * abertura antes da primeira tela, e ela tem que ser a mesma da tela.
 */
export default function manifesto(): MetadataRoute.Manifest {
  return {
    name: NOME_DO_PRODUTO,
    short_name: NOME_DO_PRODUTO,
    description: DESCRITOR_DO_PRODUTO,
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#0b0a11',
    theme_color: '#0b0a11',
    lang: 'pt-BR',
    icons: [
      { src: '/icone-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icone-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icone-mascaravel-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
