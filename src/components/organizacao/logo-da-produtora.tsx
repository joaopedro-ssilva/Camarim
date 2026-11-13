'use client'

import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useImagensDisponiveis } from '@/components/providers/permissoes'
import { useAvisos } from '@/components/ui/avisos'
import { Botao } from '@/components/ui/botao'
import { ModalEmBreve } from '@/components/ui/modal-em-breve'
import { enviarImagem, mensagemDoErro, remover } from '@/lib/http'
import { cn, iniciais } from '@/lib/ui'
import { ACEITE_DE_CAPA, validarCapa } from '@/modules/eventos/capa'

/**
 * Logo da produtora (Configurações). Salva na hora, sem passar pelo "Salvar
 * alterações" do painel: imagem não é campo que se descarta, e esperar o botão
 * de baixo deixaria a pessoa achando que já tinha trocado.
 *
 * A prévia local aparece no instante da escolha (otimista); a barra lateral e o
 * cabeçalho, que são do servidor, se atualizam pelo `router.refresh()` quando o
 * envio volta — a entidade inteira mudou, não uma célula (regra 9).
 */
export function LogoDaProdutora({
  nome,
  logoUrl,
  podeEditar,
}: {
  nome: string
  logoUrl: string | null
  podeEditar: boolean
}) {
  const router = useRouter()
  const avisos = useAvisos()
  const imagensDisponiveis = useImagensDisponiveis()
  const entrada = useRef<HTMLInputElement>(null)
  const [atual, setAtual] = useState(logoUrl)
  const [previa, setPrevia] = useState<string | null>(null)
  const [emBreve, setEmBreve] = useState(false)

  function soltarPrevia() {
    if (previa) URL.revokeObjectURL(previa)
    setPrevia(null)
  }

  const enviar = useMutation({
    mutationFn: (arquivo: File) => enviarImagem<{ logoUrl: string }>('/api/organizacao/logo', arquivo, 1024),
    onSuccess: ({ logoUrl: nova }) => {
      setAtual(nova)
      soltarPrevia()
      router.refresh()
    },
    onError: (erro) => {
      soltarPrevia()
      avisos.falhou('Não consegui salvar a logo', mensagemDoErro(erro))
    },
  })

  const tirar = useMutation({
    mutationFn: () => remover<{ logoUrl: null }>('/api/organizacao/logo'),
    onMutate: () => {
      const antes = atual
      setAtual(null)
      return { antes }
    },
    onSuccess: () => router.refresh(),
    onError: (erro, _variaveis, contexto) => {
      setAtual(contexto?.antes ?? null)
      avisos.falhou('Não consegui tirar a logo', mensagemDoErro(erro))
    },
  })

  const mostrada = previa ?? atual

  return (
    <div className="flex items-center gap-4 sm:col-span-2">
      <span
        aria-hidden
        className={cn(
          'grid size-16 shrink-0 place-items-center overflow-hidden rounded-[var(--raio-medio)]',
          mostrada
            ? 'border border-linha-forte bg-white/[0.04]'
            : 'border border-acento-borda bg-[rgba(188,242,63,0.1)] text-lg font-extrabold text-acento',
        )}
      >
        {mostrada ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local (blob:) ou WebP já recomprimido no servidor.
          <img src={mostrada} alt="" className={cn('size-full object-contain', enviar.isPending && 'opacity-60')} />
        ) : (
          <span className="display">{iniciais(nome)}</span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="rotulo">Logo</span>
        {podeEditar ? (
          <span className="flex flex-wrap items-center gap-2">
            <Botao
              variante="secundario"
              tamanho="sm"
              carregando={enviar.isPending}
              onClick={() => (imagensDisponiveis ? entrada.current?.click() : setEmBreve(true))}
            >
              {atual ? 'Trocar logo' : 'Enviar logo'}
            </Botao>
            {atual && !enviar.isPending ? (
              <Botao variante="fantasma" tamanho="sm" onClick={() => tirar.mutate()}>
                Remover
              </Botao>
            ) : null}
            <span className="text-xs text-tinta3">Quadrada fica melhor. JPG, PNG ou WebP.</span>
          </span>
        ) : (
          <span className="text-xs text-tinta3">
            {atual ? 'Aparece na barra lateral da equipe.' : 'Sem logo: a barra lateral mostra as iniciais.'}
          </span>
        )}
      </span>
      <input
        ref={entrada}
        type="file"
        accept={ACEITE_DE_CAPA}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0]
          evento.target.value = ''
          if (!arquivo) return
          const problema = validarCapa(arquivo)
          if (problema) {
            avisos.falhou('Não deu para usar essa imagem', problema)
            return
          }
          soltarPrevia()
          setPrevia(URL.createObjectURL(arquivo))
          enviar.mutate(arquivo)
        }}
      />
      <ModalEmBreve
        aberto={emBreve}
        aoFechar={() => setEmBreve(false)}
        funcao="Logo da produtora"
        detalhe="Quando estiver no ar, a logo que você enviar aparece na barra lateral de toda a equipe, no lugar das iniciais."
      />
    </div>
  )
}
