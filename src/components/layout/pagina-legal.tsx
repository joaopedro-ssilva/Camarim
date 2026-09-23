import Link from 'next/link'
import { VERSAO_DOS_TERMOS } from '@/lib/termos'

/**
 * Moldura das páginas legais.
 *
 * O texto definitivo é pendência declarada da seção 13 da especificação e
 * precisa existir ANTES de qualquer usuário real entrar. O aviso abaixo é
 * proposital e visível: página legal com texto de mentira é pior do que página
 * legal ausente, porque parece resolvida.
 */
export function PaginaLegal({ titulo }: { titulo: string }) {
  return (
    <main className="palco min-h-dvh">
      <div className="mx-auto max-w-2xl px-4 py-12">
      <Link href="/" className="text-xs font-medium text-tinta3 hover:text-tinta">
        ← Voltar
      </Link>

      <h1 className="display mt-6 text-2xl font-bold text-tinta-forte">{titulo}</h1>
      <p className="mt-1 text-sm text-tinta3">Versão {VERSAO_DOS_TERMOS}</p>

      <div className="mt-6 rounded-[var(--raio-medio)] border border-atencao-borda bg-atencao-suave px-5 py-4">
        <p className="text-sm font-semibold text-atencao">Texto pendente</p>
        <p className="mt-1 text-sm leading-relaxed text-tinta2">
          Este documento ainda não foi redigido. É a pendência nº 3 da seção 13 da especificação
          e bloqueia a entrada do primeiro usuário real — o sistema guarda dados pessoais de
          terceiros (DJs, equipe, promoters, fornecedores) e a base legal precisa estar escrita
          antes disso, não depois.
        </p>
      </div>

      <div className="mt-8 flex flex-col gap-6 text-sm leading-relaxed text-tinta2">
        <section>
          <h2 className="mb-1 text-base font-semibold text-tinta-forte">O que o sistema guarda</h2>
          <p>
            Nome, telefone, e-mail, Instagram e chave Pix das pessoas que a organização cadastra.
            Não coletamos CPF, RG, endereço, foto nem qualquer dado sensível.
          </p>
        </section>
        <section>
          <h2 className="mb-1 text-base font-semibold text-tinta-forte">Exclusão</h2>
          <p>
            Ao excluir uma pessoa, o registro é apagado. Quando há custo de evento apontando para
            ela, os dados pessoais são anonimizados de forma irreversível e sobra apenas a
            referência contábil — o histórico financeiro não é destruído, mas a pessoa deixa de
            estar identificada.
          </p>
        </section>
        <section>
          <h2 className="mb-1 text-base font-semibold text-tinta-forte">Portabilidade</h2>
          <p>
            Os dados da organização podem ser exportados em CSV a qualquer momento, pela própria
            interface.
          </p>
        </section>
      </div>
      </div>
    </main>
  )
}
