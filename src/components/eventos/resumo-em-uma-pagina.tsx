'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Barra, Etiqueta, Painel, Valor, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { FaixaDeAviso } from '@/components/ui/faixa-de-aviso'
import {
  IconeAlerta,
  IconeBaixar,
  IconeCalendario,
  IconeLocal,
  IconePublico,
} from '@/components/ui/icones'
import { EmblemaDeEvento, PontoDeCategoria } from '@/components/ui/identidade'
import { CHAVE_TEMA, type Tema } from '@/lib/tema'
import { formatarIntervaloEvento, formatarMesAno, partesNoTimezone } from '@/lib/dates'
import { formatarPercentual, somarLista } from '@/lib/money'
import { cn, plural } from '@/lib/ui'
import { entraNasAgregacoes, TOM_STATUS } from '@/modules/eventos/domain/evento'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import type { EventoDetalhado } from '@/modules/eventos/types'
import { APURADO, PREVISTO } from '@/modules/relatorios/domain/cenario'
import type { ResultadoDoEvento } from '@/modules/relatorios/domain/calculos'

export interface GrupoDoResumo {
  categoriaId: string
  nome: string
  cor: string | null
  previstoCentavos: number
  finalCentavos: number
}

/**
 * O resultado da festa em uma página, para mandar a alguém.
 *
 * Por que isto existe: a única saída do sistema era CSV, e CSV serve para
 * conferir com o extrato, não para mostrar a um sócio. O produtor de uma festa
 * por mês quase sempre divide o lucro com alguém, e a conversa acontece no
 * WhatsApp — ele precisava de uma IMAGEM, não de uma planilha.
 *
 * Duas consequências de desenho que vêm daí:
 *
 *  1. **Caber numa tela, sem rolagem e sem aba.** Nada aqui é interativo além
 *     do botão de imprimir. É um retrato, não uma ferramenta: quem recebe o
 *     retrato não tem conta no sistema.
 *  2. **Imprimir força o tema CLARO.** O sistema é escuro, e folha escura
 *     consome tinta e sai cinza. O botão troca `data-tema` para claro, chama
 *     `print()` e devolve o tema de antes — e `@media print` no globals.css
 *     esconde a casca.
 *
 * Mostra sempre os dois cenários quando há apuração, porque é exatamente a
 * comparação que o sócio quer ver: "combinamos isso, deu isso".
 */
export function ResumoEmUmaPagina({
  evento,
  resultado,
  custos,
  receitas,
  pagoCentavos,
  contasEmAberto,
  timezone,
  comOrcamento,
}: {
  evento: EventoDetalhado
  resultado: ResultadoDoEvento
  custos: GrupoDoResumo[]
  receitas: GrupoDoResumo[]
  pagoCentavos: number
  contasEmAberto: number
  timezone: string
  /** Sem orçamento não há dois cenários para comparar: uma coluna só. */
  comOrcamento: boolean
}) {
  const [imprimindo, setImprimindo] = useState(false)
  const { orcado, realizado, temRealizado } = resultado
  const vale = temRealizado ? realizado : orcado
  const quando = partesNoTimezone(evento.dataInicio, timezone)
  const duasColunas = comOrcamento && temRealizado
  const foraDasSomas = !entraNasAgregacoes(evento) || evento.status === 'rascunho'

  /*
   * Troca o tema para claro, imprime e devolve. O `requestAnimationFrame` duplo
   * não é superstição: `print()` é síncrono e bloqueia, então sem esperar dois
   * quadros o navegador captura a folha com o tema antigo ainda pintado.
   */
  function imprimir() {
    const raiz = document.documentElement
    const anterior = (raiz.dataset.tema as Tema | undefined) ?? 'escuro'
    setImprimindo(true)
    raiz.dataset.tema = 'claro'
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.print()
        raiz.dataset.tema = anterior
        try {
          const salvo = window.localStorage.getItem(CHAVE_TEMA)
          if (salvo === 'escuro' || salvo === 'claro') raiz.dataset.tema = salvo
        } catch {
          // Armazenamento bloqueado: o tema anterior já foi devolvido acima.
        }
        setImprimindo(false)
      }),
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 px-4 pb-10 pt-6 sm:px-8">
      {/* Fora da folha: é o controle, não o conteúdo. */}
      <div className="fora-da-folha flex flex-wrap items-center justify-between gap-3">
        <Link
          href={`/eventos/${evento.id}`}
          className="text-xs font-semibold text-tinta2 hover:text-tinta"
        >
          ← Voltar para a festa
        </Link>
        <Botao variante="secundario" tamanho="sm" onClick={imprimir} carregando={imprimindo}>
          <IconeBaixar className="size-4" />
          Imprimir ou salvar em PDF
        </Botao>
      </div>

      {/*
        Evento cancelado ou em rascunho NAO entra nas somas do sistema
        (`entraNasAgregacoes`), e esta pagina existe para ser mandada a alguem.
        Sem este aviso, o socio receberia o resultado de uma festa que nao
        aconteceu com a mesma cara do resultado de uma que aconteceu — e o
        numero, sozinho, nao tem como dizer a diferenca.
      */}
      {foraDasSomas ? (
        <FaixaDeAviso
          tom={evento.status === 'cancelado' ? 'critico' : 'atencao'}
          icone={<IconeAlerta />}
          titulo={
            evento.status === 'cancelado'
              ? 'Festa cancelada'
              : evento.arquivado
                ? 'Festa arquivada'
                : 'Festa ainda em rascunho'
          }
        >
          Os números abaixo existem, mas esta festa fica de fora dos totais do mês e do
          comparativo.
        </FaixaDeAviso>
      ) : null}

      <Vidro className="flex flex-col gap-5 px-7 py-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <span className="flex min-w-0 items-center gap-4">
            <EmblemaDeEvento nome={evento.nome} cor={evento.cor} tamanho="grande" />
            <span className="min-w-0">
              {/* h1 e nao span: esta pagina e um documento, e documento tem titulo. */}
              <h1 className="display block truncate text-xl font-bold text-tinta-forte">
                {evento.nome}
              </h1>
              <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-tinta2">
                <span className="inline-flex items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:text-tinta3">
                  <IconeCalendario />
                  {formatarIntervaloEvento(evento.dataInicio, evento.dataFim, timezone)}
                </span>
                {evento.localNome ? (
                  <span className="inline-flex items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:text-tinta3">
                    <IconeLocal />
                    {evento.localNome}
                  </span>
                ) : null}
                {evento.publicoPagante ? (
                  <span className="inline-flex items-center gap-1.5 [&>svg]:size-3.5 [&>svg]:text-tinta3">
                    <IconePublico />
                    {plural(evento.publicoPagante, 'pagante', 'pagantes')}
                  </span>
                ) : null}
              </span>
            </span>
          </span>
          <Etiqueta tom={TOM_STATUS[evento.status]} comPonto>
            {ROTULO_STATUS[evento.status]}
          </Etiqueta>
        </div>

        {/*
          O resultado em caixa própria, na cor da regra 2 do design: lima quando
          já aconteceu, violeta enquanto é plano.
        */}
        <div
          className={cn(
            'flex flex-wrap items-end justify-between gap-x-8 gap-y-3 rounded-[var(--raio-medio)] border px-6 py-5',
            temRealizado
              ? 'border-acento-borda bg-[rgba(188,242,63,0.07)]'
              : 'border-violeta-borda bg-[rgba(169,139,255,0.09)]',
          )}
        >
          <span className="flex flex-col gap-1">
            <span className="rotulo">{temRealizado ? `Resultado ${APURADO.toLowerCase()}` : `Resultado ${PREVISTO.toLowerCase()}`}</span>
            <Valor
              centavos={vale.resultado}
              lucro={temRealizado}
              previsto={!temRealizado}
              className="cifra text-3xl"
            />
          </span>
          <span className="flex flex-col gap-1 text-right">
            <span className="rotulo">Margem</span>
            <span
              className={cn(
                'num text-lg font-semibold',
                vale.resultado < 0 ? 'text-critico' : 'text-tinta-forte',
              )}
            >
              {formatarPercentual(vale.margemBps, 1)}
            </span>
          </span>
          {evento.publicoPagante && resultado.ticketMedioCentavos > 0 ? (
            <span className="flex flex-col gap-1 text-right">
              <span className="rotulo">Ticket médio</span>
              <Valor centavos={resultado.ticketMedioCentavos} className="text-lg font-semibold" />
            </span>
          ) : null}
        </div>

        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          <Conta rotulo="Receita" previsto={orcado.receitaBruta} final={realizado.receitaBruta} duasColunas={duasColunas} />
          <Conta rotulo="Custos" previsto={orcado.custoTotal} final={realizado.custoTotal} duasColunas={duasColunas} />
          <Conta
            rotulo={`Imposto · ${formatarPercentual(evento.percentualImpostoBps, evento.percentualImpostoBps % 100 === 0 ? 0 : 1)}`}
            previsto={orcado.imposto}
            final={realizado.imposto}
            duasColunas={duasColunas}
          />
          <div className="flex flex-col gap-1">
            <dt className="rotulo">Pago até agora</dt>
            <dd>
              <Valor centavos={pagoCentavos} className="text-md font-semibold text-tinta-forte" />
              <Barra
                fracao={orcado.custoTotal > 0 ? pagoCentavos / orcado.custoTotal : 0}
                altura="sm"
                className="my-2"
              />
              <span className="text-2xs text-tinta3">
                {contasEmAberto > 0
                  ? `${plural(contasEmAberto, 'conta em aberto', 'contas em aberto')}`
                  : 'nada em aberto'}
              </span>
            </dd>
          </div>
        </dl>
      </Vidro>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Quadro titulo="Receitas por categoria" grupos={receitas} duasColunas={duasColunas} />
        <Quadro titulo="Custos por categoria" grupos={custos} duasColunas={duasColunas} />
      </div>

      <p className="text-2xs text-tinta4">
        Resumo de {formatarMesAno(quando.ano, quando.mes)}
        {temRealizado ? ' · valores apurados' : ' · valores previstos, a festa ainda não foi apurada'}
      </p>
    </div>
  )
}

function Conta({
  rotulo,
  previsto,
  final,
  duasColunas,
}: {
  rotulo: string
  previsto: number
  final: number
  duasColunas: boolean
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="rotulo">{rotulo}</dt>
      <dd className="flex flex-col gap-0.5">
        <Valor
          centavos={duasColunas ? final : previsto}
          className="text-md font-semibold text-tinta-forte"
        />
        {duasColunas ? (
          <span className="text-2xs text-tinta3">
            {PREVISTO.toLowerCase()} <Valor centavos={previsto} semSimbolo />
          </span>
        ) : null}
      </dd>
    </div>
  )
}

/** Uma tabela de leitura por natureza, com a cor de identidade da categoria. */
function Quadro({
  titulo,
  grupos,
  duasColunas,
}: {
  titulo: string
  grupos: GrupoDoResumo[]
  duasColunas: boolean
}) {
  if (grupos.length === 0) {
    return (
      <Painel titulo={titulo}>
        <p className="border-t border-linha px-6 py-5 text-xs text-tinta3">Nada lançado.</p>
      </Painel>
    )
  }

  const totalPrevisto = somarLista(grupos.map((grupo) => grupo.previstoCentavos))
  const totalFinal = somarLista(grupos.map((grupo) => grupo.finalCentavos))

  return (
    <Painel titulo={titulo}>
      <ul className="border-t border-linha">
        {grupos.map((grupo) => (
          <li
            key={grupo.categoriaId}
            className="flex items-center gap-3 border-b border-linha-sutil px-6 py-3 last:border-0"
          >
            <PontoDeCategoria nome={grupo.nome} cor={grupo.cor} />
            <span className="min-w-0 flex-1 truncate text-sm text-tinta">{grupo.nome}</span>
            {duasColunas ? (
              <Valor centavos={grupo.previstoCentavos} semSimbolo className="w-24 text-right text-xs text-tinta3" />
            ) : null}
            <Valor
              centavos={duasColunas ? grupo.finalCentavos : grupo.previstoCentavos}
              className="w-28 text-right text-sm font-semibold text-tinta-forte"
            />
          </li>
        ))}
        <li className="flex items-center gap-3 bg-afundado px-6 py-3">
          <span className="min-w-0 flex-1 text-sm font-semibold text-tinta2">Total</span>
          {duasColunas ? (
            <Valor centavos={totalPrevisto} semSimbolo className="w-24 text-right text-xs text-tinta3" />
          ) : null}
          <Valor
            centavos={duasColunas ? totalFinal : totalPrevisto}
            destacado
            className="w-28 text-right text-sm text-tinta-forte"
          />
        </li>
      </ul>
    </Painel>
  )
}
