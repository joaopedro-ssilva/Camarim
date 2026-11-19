import Link from 'next/link'
import type { ReactNode } from 'react'
import { Marca } from '@/components/layout/marca'
import { RESPONSAVEL, VERSAO_DOS_TERMOS } from '@/lib/termos'
import { cn } from '@/lib/ui'

/**
 * Peças das páginas legais (/termos e /privacidade).
 *
 * Server Component puro: documento legal não precisa de JavaScript, e tem de
 * abrir em qualquer aparelho, inclusive impresso. O índice é lista de âncoras.
 */

export interface ItemDoIndice {
  id: string
  titulo: string
}

/** A data da versão, por extenso: "19 de novembro de 2026". */
function dataPorExtenso(iso: string): string {
  const [ano, mes, dia] = iso.split('-').map(Number)
  const meses = [
    'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
  ]
  return `${dia} de ${meses[(mes ?? 1) - 1]} de ${ano}`
}

export function PaginaLegal({
  titulo,
  resumo,
  indice,
  outro,
  children,
}: {
  titulo: string
  /** "Em resumo": o essencial em poucas linhas, para quem não vai ler tudo. */
  resumo: ReactNode
  indice: ItemDoIndice[]
  /** O outro documento, para o link do rodapé. */
  outro: { href: string; titulo: string }
  children: ReactNode
}) {
  const faltaDado = Object.values(RESPONSAVEL).some((valor) => !valor)

  return (
    <main className="palco min-h-dvh">
      <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 pb-20 pt-10 sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" aria-label="Página inicial">
            <Marca />
          </Link>
          <Link href={outro.href} className="text-sm font-medium text-tinta2 hover:text-tinta-forte">
            {outro.titulo} →
          </Link>
        </header>

        <div>
          <h1 className="display text-2xl font-bold text-tinta-forte">{titulo}</h1>
          <p className="mt-2 text-sm text-tinta3">
            Versão de {dataPorExtenso(VERSAO_DOS_TERMOS)}, vigente desde essa data.
          </p>
        </div>

        {faltaDado ? (
          <div className="rounded-[var(--raio-medio)] border border-atencao-borda bg-atencao-suave px-5 py-4 text-sm leading-relaxed text-tinta2">
            <strong className="text-atencao">Dados de identificação a preencher.</strong> Os
            trechos marcados em destaque dependem dos dados da empresa responsável e serão
            completados antes da versão final.
          </div>
        ) : null}

        <section
          aria-labelledby="resumo"
          className="vidro rounded-[var(--raio-grande)] px-6 py-5 text-md leading-relaxed text-tinta"
        >
          <h2 id="resumo" className="rotulo mb-3 text-tinta3">
            Em resumo
          </h2>
          {resumo}
          <p className="mt-3 text-sm text-tinta3">
            O resumo ajuda a ler; o que vale é o texto completo abaixo.
          </p>
        </section>

        <nav aria-label="Índice" className="solido rounded-[var(--raio-grande)] px-6 py-5">
          <h2 className="rotulo mb-3 text-tinta3">Índice</h2>
          <ol className="grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
            {indice.map((item, posicao) => (
              <li key={item.id}>
                <a href={`#${item.id}`} className="text-tinta2 hover:text-tinta-forte">
                  <span className="num mr-2 text-tinta3">{posicao + 1}.</span>
                  {item.titulo}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="flex flex-col gap-9 text-md leading-relaxed text-tinta2">{children}</article>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-linha pt-6 text-sm text-tinta3">
          <span>Versão {VERSAO_DOS_TERMOS}</span>
          <span className="flex gap-5">
            <Link href={outro.href} className="hover:text-tinta-forte">
              {outro.titulo}
            </Link>
            <Link href="/" className="hover:text-tinta-forte">
              Página inicial
            </Link>
          </span>
        </footer>
      </div>
    </main>
  )
}

/** Uma seção numerada do documento. O número vem da posição no índice. */
export function Secao({
  item,
  numero,
  children,
}: {
  item: ItemDoIndice
  numero: number
  children: ReactNode
}) {
  return (
    <section id={item.id} aria-labelledby={`${item.id}-titulo`} className="scroll-mt-6">
      <h2 id={`${item.id}-titulo`} className="mb-3 text-lg font-semibold text-tinta-forte">
        <span className="num mr-2 text-tinta3">{numero}.</span>
        {item.titulo}
      </h2>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  )
}

export function Lista({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-1.5 pl-5 marker:text-tinta3">{children}</ul>
}

/** Termo em destaque no texto: o que se define. */
export function Termo({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-tinta-forte">{children}</strong>
}

/**
 * Um dado do responsável. Vazio, aparece como lacuna à vista ("a preencher"),
 * nunca como texto inventado.
 */
export function Dado({ campo, rotulo }: { campo: keyof typeof RESPONSAVEL; rotulo: string }) {
  const valor = RESPONSAVEL[campo]
  if (valor) return <span className="text-tinta-forte">{valor}</span>
  return (
    <span className="rounded-[var(--raio-pequeno)] border border-atencao-borda bg-atencao-suave px-1.5 py-0.5 text-sm font-medium text-atencao">
      {rotulo} a preencher
    </span>
  )
}

/** Tabela de leitura simples; empilha no celular. */
export function Tabela({
  colunas,
  linhas,
}: {
  colunas: string[]
  linhas: ReactNode[][]
}) {
  return (
    <>
      {/* Celular: cada linha vira um bloco empilhado. Rolagem lateral esconderia
          justamente a última coluna (CLAUDE.md seção 8, "tabela de leitura"). */}
      <ul className="solido flex flex-col rounded-[var(--raio-medio)] text-sm sm:hidden">
        {linhas.map((linha, i) => (
          <li key={i} className={cn('flex flex-col gap-2 px-4 py-3.5', i > 0 && 'border-t border-linha')}>
            <span className="font-semibold text-tinta-forte">{linha[0]}</span>
            {linha.slice(1).map((celula, j) => (
              <span key={j} className="flex flex-col gap-0.5">
                <span className="rotulo text-tinta3">{colunas[j + 1]}</span>
                <span className="text-tinta2">{celula}</span>
              </span>
            ))}
          </li>
        ))}
      </ul>
    <div className="solido hidden overflow-x-auto rounded-[var(--raio-medio)] sm:block">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-linha">
            {colunas.map((coluna) => (
              <th key={coluna} scope="col" className="rotulo px-4 py-3 align-bottom text-tinta3">
                {coluna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map((linha, i) => (
            <tr key={i} className={cn('align-top', i > 0 && 'border-t border-linha')}>
              {linha.map((celula, j) => (
                <td key={j} className={cn('px-4 py-3', j === 0 ? 'font-medium text-tinta-forte' : 'text-tinta2')}>
                  {celula}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    </>
  )
}
