'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { CartaoDeEntrada, Destaque } from '@/components/layout/cartao-de-entrada'
import { Botao } from '@/components/ui/botao'
import { Campo, Entrada } from '@/components/ui/campo'
import { authClient } from '@/lib/auth-client'

/**
 * Primeiro acesso: criar a organização.
 *
 * Junto com ela nascem as categorias e canais padrão em português (seção 9),
 * pela rota /api/organizacao/padroes. Organização vazia é tela vazia, e tela
 * vazia no primeiro minuto é a melhor forma de perder o cliente.
 */
export default function PaginaDeCriacaoDeOrganizacao() {
  const router = useRouter()
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  function gerarSlug(valor: string): string {
    return (
      valor
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || `org-${Date.now()}`
    )
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)

    const criada = await authClient.organization.create({
      name: nome,
      // Slug com sufixo aleatório curto: duas produtoras podem se chamar igual,
      // e colisão de slug na criação da conta é uma péssima primeira impressão.
      slug: `${gerarSlug(nome)}-${Math.random().toString(36).slice(2, 6)}`,
    })

    if (criada.error) {
      setErro('não consegui criar a organização; tente de novo')
      setEnviando(false)
      return
    }

    await authClient.organization.setActive({ organizationId: criada.data.id })
    // Categorias e canais padrão. Falhar aqui não impede o uso: a tela de
    // cadastros permite criar tudo à mão.
    await fetch('/api/organizacao/padroes', { method: 'POST' }).catch(() => undefined)

    router.refresh()
    /*
     * Vai para as seis perguntas, nao para o Inicio. Esta tela continua com UM
     * campo de proposito -- pedir seis respostas antes de a organizacao existir
     * seria pedagio no primeiro minuto. As perguntas vem depois, com a casca a
     * vista, e la "Deixar como esta" e um botao de verdade.
     */
    router.push('/comecar')
  }

  return (
    <CartaoDeEntrada
      titulo={
        <>
          Dê nome à sua <Destaque>produtora.</Destaque>
        </>
      }
      apoio="O nome da produtora ou da casa. É o que aparece no topo do sistema e nos convites."
    >
      <form onSubmit={enviar} className="flex flex-col gap-5">

        <Campo rotulo="Nome" obrigatorio>
          {(props) => (
            <Entrada
              {...props}
              required
              autoFocus
              placeholder="Produtora Meia-Noite"
              value={nome}
              onChange={(evento) => setNome(evento.target.value)}
            />
          )}
        </Campo>

        {erro ? (
          <p role="alert" className="text-sm text-critico first-letter:uppercase">
            {erro}
          </p>
        ) : null}

        <Botao type="submit" variante="primario" carregando={enviando} className="w-full">
          Criar organização
        </Botao>
      </form>
    </CartaoDeEntrada>
  )
}
