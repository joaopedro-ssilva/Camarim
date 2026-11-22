'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { useMemo, useState, type ComponentType } from 'react'
import { useAtalho } from '@/components/ui/atalho'
import { EmblemaDeEvento } from '@/components/ui/identidade'
import { IconeCaixa, IconeEtiqueta, IconeLocal, IconeMais, IconePessoas } from '@/components/ui/icones'
import { formatarDataCurta } from '@/lib/dates'
import { buscar } from '@/lib/http'
import { chaves } from '@/lib/query'
import { cn } from '@/lib/ui'
import { reidratarEvento, type EventoNaListaSerializado } from '@/modules/eventos/wire'
import { comUnidade } from '@/modules/estoque/domain/estoque'
import type { ItemVisivel } from '@/modules/estoque/types'
import type { CategoriaVisivel } from '@/modules/categorias/types'
import type { LocalVisivel } from '@/modules/locais/types'
import { ROTULO_TIPO } from '@/modules/pessoas/schema'
import type { PessoaVisivel } from '@/modules/pessoas/types'

export interface DestinoDaPaleta {
  href: string
  rotulo: string
  Icone: ComponentType<{ className?: string }>
}

interface Item {
  id: string
  rotulo: string
  apoio?: string
  icone: React.ReactNode
  ir: () => void
}

/** Sem acento e sem caixa: "baile de aniversario" acha "Baile de Aniversário". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/**
 * Ctrl+K (⌘K no Mac): ir a qualquer tela, evento, pessoa, categoria, local ou item
 * de estoque pelo nome, sem tirar a mão do teclado. Abre de qualquer lugar,
 * inclusive digitando (ui/atalho.tsx).
 *
 * Lista o que a pessoa ENXERGA: os destinos vêm da mesma navegação filtrada da
 * casca (ajustes e restrição já aplicados) e os eventos, da API — que o banco já
 * recorta para o membro restrito (db/sql/acesso.sql). Os eventos usam a MESMA
 * chave de cache da tela de Eventos: quem já passou por lá abre a paleta cheia;
 * quem não passou vê "Carregando eventos…" só na primeira vez (seção 7).
 */
export function PaletaDeComandos({
  destinos,
  podeCriarEvento,
  timezone,
}: {
  destinos: DestinoDaPaleta[]
  podeCriarEvento: boolean
  timezone: string
}) {
  const router = useRouter()
  const [aberta, setAberta] = useState(false)
  const [busca, setBusca] = useState('')
  const [indice, setIndice] = useState(0)

  useAtalho('mod+k', () => setAberta((atual) => !atual), {
    descricao: 'Ir para uma tela ou evento',
    grupo: 'navegação',
  })

  const { data: eventos, isPending } = useQuery({
    queryKey: chaves.eventos(),
    queryFn: async () => (await buscar<EventoNaListaSerializado[]>('/api/eventos')).map(reidratarEvento),
    enabled: aberta,
  })

  /*
   * Cadastros e estoque só se buscam para quem tem a tela na navegação: o membro
   * restrito não a tem, e a paleta não pode sugerir um destino que dá 404. Só
   * ao abrir, e com as mesmas chaves das telas: quem já passou por lá não busca.
   */
  const temDestino = (href: string) => destinos.some((destino) => destino.href === href)
  const { data: pessoas } = useQuery({
    queryKey: chaves.pessoas(),
    queryFn: () => buscar<PessoaVisivel[]>('/api/pessoas'),
    enabled: aberta && temDestino('/cadastros/pessoas'),
  })
  const { data: categorias } = useQuery({
    queryKey: chaves.categorias(),
    queryFn: () => buscar<CategoriaVisivel[]>('/api/categorias?incluirInativas=true'),
    enabled: aberta && temDestino('/cadastros/categorias'),
  })
  const { data: locais } = useQuery({
    queryKey: ['locais', 'todos'],
    queryFn: () => buscar<LocalVisivel[]>('/api/locais?incluirInativos=true'),
    enabled: aberta && temDestino('/cadastros/locais'),
  })
  const { data: itensDeEstoque } = useQuery({
    queryKey: chaves.estoque(),
    queryFn: () => buscar<ItemVisivel[]>('/api/estoque/itens?incluirInativos=true'),
    enabled: aberta && temDestino('/estoque'),
  })

  function ir(href: string) {
    setAberta(false)
    router.push(href)
  }

  const itens = useMemo<Item[]>(() => {
    const termos = normalizar(busca).split(/\s+/).filter(Boolean)
    const casa = (texto: string) => termos.every((termo) => normalizar(texto).includes(termo))
    const lista: Item[] = []
    if (podeCriarEvento && casa('criar evento novo')) {
      lista.push({
        id: 'acao-criar',
        rotulo: 'Criar evento',
        icone: <IconeMais className="size-4" />,
        ir: () => ir('/eventos?novo=1'),
      })
    }
    for (const destino of destinos) {
      if (!casa(destino.rotulo)) continue
      lista.push({
        id: `destino-${destino.href}`,
        rotulo: destino.rotulo,
        icone: <destino.Icone className="size-4" />,
        ir: () => ir(destino.href),
      })
    }
    for (const evento of eventos ?? []) {
      if (!casa(`${evento.nome} ${evento.localNome ?? ''}`)) continue
      lista.push({
        id: `evento-${evento.id}`,
        rotulo: evento.nome,
        apoio: [formatarDataCurta(evento.dataInicio, timezone), evento.localNome].filter(Boolean).join(' · '),
        icone: <EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="mini" />,
        ir: () => ir(`/eventos/${evento.id}`),
      })
      if (lista.length > 40) break
    }

    // Com a caixa vazia, a lista fica nas telas e nos eventos: cadastro só aparece
    // quando se procura por ele, senão empurraria o que mais se usa para baixo.
    if (termos.length > 0) {
      const cadastro = (
        tipo: string,
        rotulo: string,
        apoio: string,
        href: string,
        Icone: ComponentType<{ className?: string }>,
        id: string,
      ) => {
        if (lista.length > 60 || !casa(`${rotulo} ${apoio}`)) return
        lista.push({ id: `${tipo}-${id}`, rotulo, apoio, icone: <Icone className="size-4" />, ir: () => ir(href) })
      }
      for (const pessoa of pessoas ?? []) {
        if (!pessoa.ativo) continue
        const tipos = pessoa.tipos.map((tipo) => ROTULO_TIPO[tipo]).join(', ')
        cadastro('pessoa', pessoa.nome, tipos ? `Pessoa · ${tipos}` : 'Pessoa', '/cadastros/pessoas', IconePessoas, pessoa.id)
      }
      for (const categoria of categorias ?? []) {
        if (!categoria.ativo) continue
        cadastro('categoria', categoria.nome, `Categoria de ${categoria.natureza}`, '/cadastros/categorias', IconeEtiqueta, categoria.id)
      }
      for (const local of locais ?? []) {
        if (!local.ativo) continue
        cadastro('local', local.nome, local.endereco ? `Local · ${local.endereco}` : 'Local', '/cadastros/locais', IconeLocal, local.id)
      }
      for (const item of itensDeEstoque ?? []) {
        if (!item.ativo) continue
        cadastro('estoque', item.nome, `Estoque · ${comUnidade(item.saldo, item.unidade)}`, '/estoque', IconeCaixa, item.id)
      }
    }
    return lista
    // eslint-disable-next-line react-hooks/exhaustive-deps -- \`ir\` só usa router e setAberta, estáveis.
  }, [busca, destinos, eventos, pessoas, categorias, locais, itensDeEstoque, podeCriarEvento, timezone])

  const atual = Math.min(indice, Math.max(0, itens.length - 1))

  return (
    <Dialog.Root
      open={aberta}
      onOpenChange={(abrir) => {
        setAberta(abrir)
        if (!abrir) {
          setBusca('')
          setIndice(0)
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[rgba(7,6,11,0.6)] backdrop-blur-sm" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            'camada-entra fixed left-1/2 top-[12vh] z-50 flex w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 flex-col',
            'overflow-hidden rounded-[var(--raio-grande)] border border-[var(--vidro-borda)] bg-elevado',
            'shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_40px_80px_-30px_rgba(0,0,0,0.9)]',
          )}
        >
          <Dialog.Title className="sr-only">Ir para</Dialog.Title>
          <input
            autoFocus
            value={busca}
            onChange={(evento) => {
              setBusca(evento.target.value)
              setIndice(0)
            }}
            onKeyDown={(evento) => {
              if (evento.key === 'ArrowDown') {
                evento.preventDefault()
                setIndice(Math.min(atual + 1, itens.length - 1))
              } else if (evento.key === 'ArrowUp') {
                evento.preventDefault()
                setIndice(Math.max(atual - 1, 0))
              } else if (evento.key === 'Enter') {
                evento.preventDefault()
                itens[atual]?.ir()
              }
            }}
            placeholder="Ir para uma tela ou evento…"
            aria-label="Ir para uma tela ou evento"
            role="combobox"
            aria-expanded
            aria-controls="paleta-lista"
            aria-activedescendant={itens[atual] ? `paleta-${itens[atual].id}` : undefined}
            className="h-14 border-b border-linha bg-transparent px-5 text-md text-tinta-forte outline-none placeholder:text-tinta3"
          />
          <ul id="paleta-lista" role="listbox" aria-label="Resultados" className="max-h-[50vh] overflow-y-auto p-2">
            {itens.map((item, posicao) => (
              <li
                key={item.id}
                id={`paleta-${item.id}`}
                role="option"
                aria-selected={posicao === atual}
                onMouseMove={() => setIndice(posicao)}
                onClick={item.ir}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5',
                  posicao === atual ? 'bg-white/[0.07] text-tinta-forte' : 'text-tinta2',
                )}
              >
                <span className="grid size-7 shrink-0 place-items-center text-tinta3">{item.icone}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{item.rotulo}</span>
                  {item.apoio ? <span className="block truncate text-xs text-tinta3">{item.apoio}</span> : null}
                </span>
              </li>
            ))}
            {itens.length === 0 ? (
              <li className="px-3 py-6 text-center text-sm text-tinta3">
                {aberta && isPending && busca ? 'Carregando eventos…' : 'Nada com esse nome.'}
              </li>
            ) : null}
            {isPending && busca === '' ? (
              <li className="px-3 py-2 text-xs text-tinta3">Carregando eventos…</li>
            ) : null}
          </ul>
          <p className="border-t border-linha px-5 py-2.5 text-2xs text-tinta3">
            ↑↓ para escolher · Enter para ir · Esc para fechar
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
