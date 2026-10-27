'use client'

import { useMemo, useState } from 'react'
import { CabecalhoDePagina, Rota } from '@/components/layout/cabecalho'
import { Painel, Vidro } from '@/components/ui/basicos'
import { Botao } from '@/components/ui/botao'
import { IconeConfere } from '@/components/ui/icones'
import { useAvisos } from '@/components/ui/avisos'
import { criar, mensagemDoErro, substituir } from '@/lib/http'
import { cn, plural } from '@/lib/ui'
import {
  ajustesDasRespostas,
  PERGUNTAS,
  type NomeDePergunta,
  type Respostas,
} from '@/modules/organizacao/domain/primeiras-perguntas'
import { NOMES_DE_AJUSTE, ROTULO_AJUSTE } from '@/modules/organizacao/schema'

/**
 * As seis perguntas do primeiro acesso.
 *
 * Elas existem porque todo mundo recebia a mesma tela: seis abas, oito colunas e
 * três valores por linha, o sistema de quem faz trinta festas por mês servido a
 * quem faz uma.
 *
 * Três regras de interface, e as três vêm da auditoria, seção 7:
 *
 *  1. **Nenhuma pergunta bloqueia.** "Deixar como está" é um botão de verdade,
 *     do mesmo tamanho do outro, e leva a um sistema completo — todo padrão é
 *     `true`. Questionário que prende quem chegou não é onboarding, é pedágio.
 *  2. **A consequência aparece ENQUANTO se responde.** Cada opção escolhida
 *     mostra o que vai mudar, e o rodapé lista o que será escondido. É o que
 *     separa isto de um formulário de cadastro: aqui a resposta tem efeito
 *     visível, e quem responde vê o efeito antes de confirmar.
 *  3. **Nada aqui é definitivo**, e o rodapé diz isso. Toda resposta vira um
 *     interruptor em Configurações.
 *
 * Não há etapa, barra de progresso nem "próximo": as seis cabem numa tela, e
 * seis telas de uma pergunta cada custariam cinco cliques a mais para a mesma
 * informação.
 */
export function PrimeirasPerguntas() {
  const avisos = useAvisos()
  const [respostas, setRespostas] = useState<Respostas>({})
  const [enviando, setEnviando] = useState<'salvar' | 'pular' | null>(null)

  const ajustes = useMemo(() => ajustesDasRespostas(respostas), [respostas])
  const escondidos = NOMES_DE_AJUSTE.filter((nome) => !ajustes[nome])
  const respondidas = PERGUNTAS.filter((pergunta) => respostas[pergunta.nome]).length

  async function salvar() {
    setEnviando('salvar')
    try {
      await substituir('/api/organizacao/ajustes', { ...ajustes, encerrarOnboarding: true })
      irParaOInicio()
    } catch (erro) {
      setEnviando(null)
      avisos.falhou('não consegui salvar suas respostas', mensagemDoErro(erro))
    }
  }

  async function pular() {
    setEnviando('pular')
    try {
      await criar('/api/organizacao/ajustes', {})
      irParaOInicio()
    } catch (erro) {
      setEnviando(null)
      avisos.falhou('não consegui continuar', mensagemDoErro(erro))
    }
  }

  /*
   * Navegação de documento inteiro, e não `router.refresh()` seguido de
   * `router.push()`. A primeira tentativa foi essa, e ela não funciona:
   * `refresh()` é assíncrono, o `push()` sai na frente e o Início chega com a
   * casca que o cache de rota do cliente já tinha — com os itens que acabaram
   * de ser desligados ainda na barra lateral. Medido: a aba do evento vinha
   * certa (navegação nova) e a barra lateral vinha errada.
   *
   * Os ajustes descem pela casca como prop de Server Component, então trocar
   * um deles é trocar a moldura da aplicação inteira. É a mesma razão pela
   * qual o interruptor de Configurações recarrega a página. A regra nº 8
   * proíbe revalidar depois de editar CÉLULA; isto não é célula, é a conta.
   */
  function irParaOInicio() {
    window.location.assign('/dashboard')
  }

  return (
    <Rota>
      <CabecalhoDePagina
        titulo="Seis perguntas e o sistema fica do seu tamanho"
        apoio="Cada resposta liga ou desliga algo que você vai ver na próxima tela. Nenhuma é definitiva — tudo isto vira interruptor em Configurações."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex flex-col gap-5">
          {PERGUNTAS.map((pergunta, indice) => (
            <Painel key={pergunta.nome}>
              <div className="flex flex-col gap-4 px-6 pb-5 pt-5">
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

                <div className="flex flex-wrap gap-2">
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
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-tinta2">
                    <IconeConfere className="mt-px size-3.5 shrink-0 text-acento" />
                    {efeitoEscolhido(pergunta.nome)}
                  </p>
                ) : null}
              </div>
            </Painel>
          ))}
        </div>

        {/*
          O resumo fica em vidro e colado: ele é a prova de que as perguntas
          fazem alguma coisa. Sem ele, responder seis perguntas e ir para o
          Início seria um ato de fé.
        */}
        <Vidro className="flex flex-col gap-4 px-6 py-6 lg:sticky lg:top-6">
          <span className="rotulo">O que você vai ver</span>

          {escondidos.length === 0 ? (
            <p className="text-xs leading-relaxed text-tinta2">
              {respondidas === 0
                ? 'Responda e a lista do que fica escondido aparece aqui. Sem responder nada, você recebe o sistema completo.'
                : 'Com estas respostas, o sistema completo. Nada foi escondido.'}
            </p>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-tinta2">
                {plural(escondidos.length, 'tela fica escondida', 'telas ficam escondidas')}. Nada é
                apagado: religar em Configurações devolve tudo como estava.
              </p>
              <ul className="flex flex-col gap-2">
                {escondidos.map((nome) => (
                  <li key={nome} className="flex items-start gap-2 text-xs text-tinta3">
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-tinta4" />
                    {ROTULO_AJUSTE[nome].titulo}
                  </li>
                ))}
              </ul>
            </>
          )}

          <span aria-hidden className="h-px bg-linha" />

          <Botao
            variante="primario"
            className="w-full"
            carregando={enviando === 'salvar'}
            disabled={enviando !== null}
            onClick={() => void salvar()}
          >
            {respondidas === 0 ? 'Começar com tudo' : 'Começar assim'}
          </Botao>
          <Botao
            variante="fantasma"
            className="w-full"
            carregando={enviando === 'pular'}
            disabled={enviando !== null}
            onClick={() => void pular()}
          >
            Deixar como está
          </Botao>
          <p className="text-2xs leading-relaxed text-tinta4">
            {respondidas > 0
              ? `${plural(respondidas, 'pergunta respondida', 'perguntas respondidas')} de ${PERGUNTAS.length}. As que faltam ficam no padrão, que é mostrar.`
              : 'Pular entrega o sistema inteiro. Você mexe nisto depois, em Configurações.'}
          </p>
        </Vidro>
      </div>
    </Rota>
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
