'use client'

import { useMemo, useState } from 'react'
import { Botao } from '@/components/ui/botao'
import { IconeConfere } from '@/components/ui/icones'
import { Modal } from '@/components/ui/modal'
import { useAvisos } from '@/components/ui/avisos'
import { criar, mensagemDoErro, substituir } from '@/lib/http'
import { cn, plural } from '@/lib/ui'
import {
  ajustesDasRespostas,
  PERGUNTAS,
  type NomeDePergunta,
  type Respostas,
} from '@/modules/organizacao/domain/primeiras-perguntas'
import { AJUSTES_PADRAO, NOMES_DE_AJUSTE, ROTULO_AJUSTE } from '@/modules/organizacao/schema'

/**
 * As seis perguntas do primeiro acesso, num modal que não se fecha.
 *
 * Elas existem porque todo mundo recebia a mesma tela: seis abas, oito colunas e
 * três valores por linha, o sistema de quem faz trinta festas por mês servido a
 * quem faz uma.
 *
 * **Por que modal, e por que obrigatório** (pedido do dono do produto,
 * 2026-11-12). Na primeira versão as perguntas eram uma página, com a barra
 * lateral à vista e clicável — e quem clicava num item da barra saía sem
 * responder e nunca mais via as perguntas, a não ser por uma faixa no Início.
 * Agora a casca monta este modal em QUALQUER tela enquanto a organização não
 * respondeu nem pulou: fundo escurecido, sem X, sem Esc, sem clique fora.
 *
 * Obrigatório não é pedágio, e a diferença está no rodapé: "Deixar como está"
 * é um botão de verdade, do mesmo tamanho do outro, e leva ao sistema com todas
 * as telas. O que se obriga é DECIDIR, não responder.
 *
 * Duas regras de interface que continuam valendo:
 *
 *  1. **A consequência aparece ENQUANTO se responde.** Cada opção escolhida
 *     mostra o que vai mudar, e a coluna da direita lista o que fica desligado.
 *  2. **Nada aqui é definitivo**, e o texto diz isso. Toda resposta vira um
 *     interruptor em Configurações.
 *
 * Quem monta: `layout/casca.tsx`, só para quem pode gerenciar cadastros — os
 * ajustes valem para a organização inteira, e membro convidado não decide o
 * que a equipe vê.
 */
export function PrimeirasPerguntas() {
  const avisos = useAvisos()
  const [respostas, setRespostas] = useState<Respostas>({})
  const [enviando, setEnviando] = useState<'salvar' | 'pular' | null>(null)

  const ajustes = useMemo(() => ajustesDasRespostas(respostas), [respostas])
  const desligados = NOMES_DE_AJUSTE.filter((nome) => !ajustes[nome])
  const respondidas = PERGUNTAS.filter((pergunta) => respostas[pergunta.nome]).length

  async function salvar() {
    setEnviando('salvar')
    try {
      await substituir('/api/organizacao/ajustes', { ...ajustes, encerrarOnboarding: true })
      recarregar()
    } catch (erro) {
      setEnviando(null)
      avisos.falhou('não consegui salvar suas respostas', mensagemDoErro(erro))
    }
  }

  async function pular() {
    setEnviando('pular')
    try {
      await criar('/api/organizacao/ajustes', {})
      recarregar()
    } catch (erro) {
      setEnviando(null)
      avisos.falhou('não consegui continuar', mensagemDoErro(erro))
    }
  }

  /*
   * Navegação de documento inteiro, e não `router.refresh()`. `refresh()` é
   * assíncrono e o cache de rota do cliente devolvia a casca antiga — com os
   * itens que acabaram de ser desligados ainda na barra lateral, e com este
   * modal ainda montado, porque a casca só sabe que as perguntas acabaram
   * quando o contexto chega de novo do servidor.
   *
   * Os ajustes descem pela casca como prop de Server Component, então trocar
   * um deles é trocar a moldura da aplicação inteira. É a mesma razão pela
   * qual o interruptor de Configurações recarrega a página. A regra nº 9
   * proíbe revalidar depois de editar CÉLULA; isto não é célula, é a conta.
   */
  function recarregar() {
    window.location.assign('/dashboard')
  }

  return (
    <Modal
      aberto
      obrigatorio
      aoFechar={() => undefined}
      largura="amplo"
      titulo="Seis perguntas e o sistema fica do seu tamanho"
      descricao="Cada resposta liga ou desliga algo que você vai ver logo depois. Nenhuma é definitiva — tudo isto vira interruptor em Configurações."
      rodape={
        <>
          <p className="mr-auto hidden max-w-md text-2xs leading-relaxed text-tinta4 md:block">
            {respondidas > 0
              ? `${plural(respondidas, 'pergunta respondida', 'perguntas respondidas')} de ${PERGUNTAS.length}. As que faltam ficam no padrão.`
              : 'Pular entrega todas as telas. Você mexe nisto depois, em Configurações.'}
          </p>
          <Botao
            variante="fantasma"
            carregando={enviando === 'pular'}
            disabled={enviando !== null}
            onClick={() => void pular()}
          >
            Deixar como está
          </Botao>
          <Botao
            variante="primario"
            carregando={enviando === 'salvar'}
            disabled={enviando !== null}
            onClick={() => void salvar()}
          >
            {respondidas === 0 ? 'Começar' : 'Começar assim'}
          </Botao>
        </>
      }
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <ol className="flex flex-col divide-y divide-linha">
          {PERGUNTAS.map((pergunta, indice) => (
            <li key={pergunta.nome} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
              <span className="flex items-baseline gap-3">
                <span
                  aria-hidden
                  className="num shrink-0 text-xs font-semibold tabular-nums text-tinta4"
                >
                  {indice + 1}
                </span>
                <span className="min-w-0">
                  <span className="block text-md font-semibold text-tinta-forte">
                    {pergunta.enunciado}
                  </span>
                  <span className="mt-0.5 block text-xs text-tinta3">{pergunta.porque}</span>
                </span>
              </span>

              <div className="flex flex-wrap gap-2 pl-6">
                {pergunta.opcoes.map((opcao) => {
                  const escolhida = respostas[pergunta.nome] === opcao.valor
                  return (
                    <button
                      key={opcao.valor}
                      type="button"
                      aria-pressed={escolhida}
                      onClick={() => escolher(pergunta.nome, opcao.valor)}
                      className={cn(
                        'rounded-[var(--raio)] border px-3.5 py-2 text-sm font-medium',
                        'transition-colors duration-[var(--dur-1)]',
                        escolhida
                          ? 'border-acento-borda bg-[rgba(188,242,63,0.1)] text-acento'
                          : 'border-linha-forte text-tinta2 hover:border-linha-forte hover:text-tinta',
                      )}
                    >
                      {opcao.rotulo}
                    </button>
                  )
                })}
              </div>

              {efeitoEscolhido(pergunta.nome) ? (
                <p className="flex items-start gap-2 pl-6 text-xs leading-relaxed text-tinta2">
                  <IconeConfere className="mt-px size-3.5 shrink-0 text-acento" />
                  {efeitoEscolhido(pergunta.nome)}
                </p>
              ) : null}
            </li>
          ))}
        </ol>

        {/*
          O resumo é a prova de que as perguntas fazem alguma coisa. Sem ele,
          responder seis perguntas e seguir seria um ato de fé. Colado no topo
          enquanto a coluna da esquerda rola.
        */}
        <aside className="vidro flex flex-col gap-3 rounded-[var(--raio-grande)] px-5 py-5 lg:sticky lg:top-0">
          <span className="rotulo">O que fica desligado</span>
          <p className="text-xs leading-relaxed text-tinta2">
            {desligados.length === 0
              ? 'Nada. Com estas respostas, o sistema completo.'
              : 'Nada é apagado: religar em Configurações devolve tudo como estava.'}
          </p>
          {desligados.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {desligados.map((nome) => (
                <li key={nome} className="flex items-start gap-2 text-xs text-tinta3">
                  <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-tinta4" />
                  <span>
                    {ROTULO_AJUSTE[nome].titulo}
                    {/* O orçamento nasce desligado: dizer isso evita achar que foi a resposta. */}
                    {!AJUSTES_PADRAO[nome] ? (
                      <span className="text-tinta4"> · padrão; um valor por custo</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </aside>
      </div>
    </Modal>
  )

  function escolher(nome: NomeDePergunta, valor: string) {
    // Clicar na opção já escolhida a DESMARCA: resposta errada tem de ter volta,
    // e sem isto a única saída seria escolher outra à força.
    setRespostas((atuais) => {
      if (atuais[nome] === valor) {
        const proximas = { ...atuais }
        delete proximas[nome]
        return proximas
      }
      return { ...atuais, [nome]: valor }
    })
  }

  function efeitoEscolhido(nome: NomeDePergunta): string | undefined {
    const pergunta = PERGUNTAS.find((item) => item.nome === nome)
    return pergunta?.opcoes.find((opcao) => opcao.valor === respostas[nome])?.efeito
  }
}
