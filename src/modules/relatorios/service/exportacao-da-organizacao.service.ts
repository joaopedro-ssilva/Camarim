/**
 * Exportação da organização inteira, num .zip: uma planilha por assunto e um
 * `dados.json` com tudo.
 *
 * É a portabilidade da LGPD (art. 18, V) e a saída limpa de quem deixa o
 * sistema: o que a produtora digitou aqui sai inteiro, num formato que abre sem
 * este sistema. Duas formas, para dois leitores:
 *
 *  - **planilhas**: abrem no duplo clique do Excel pt-BR (`;`, BOM, `1.234,56`),
 *    como o CSV do evento — ver domain/csv.ts;
 *  - **dados.json**: para outro sistema importar. Dinheiro em CENTAVOS inteiros
 *    e percentual em pontos-base, como no banco; datas em ISO. O que o CSV
 *    arredonda para leitura, o JSON guarda exato.
 *
 * Só o dono exporta (`exportar_organizacao`). Lê pelos SERVICES dos outros
 * módulos, como a regra nº 2 exige; o RLS segue valendo por baixo.
 */
import { dataISODeInstante, formatarHora } from '@/lib/dates'
import { formatarPercentual } from '@/lib/money'
import { contextoComPermissao } from '@/lib/tenant'
import { montarZip } from '@/lib/zip'
import * as servicoDeCanais from '@/modules/canais/service/canal.service'
import * as servicoDeCategorias from '@/modules/categorias/service/categoria.service'
import * as servicoDeCronograma from '@/modules/cronograma/service/cronograma.service'
import * as servicoDeCustos from '@/modules/custos/service/custo.service'
import * as servicoDeEventos from '@/modules/eventos/service/evento.service'
import * as servicoDeLocais from '@/modules/locais/service/local.service'
import * as servicoDePessoas from '@/modules/pessoas/service/pessoa.service'
import * as servicoDeReceitas from '@/modules/receitas/service/receita.service'
import * as servicoDeRecorrentes from '@/modules/recorrentes/service/recorrente.service'
import { ROTULO_TIPO_CANAL } from '@/modules/canais/schema'
import { ROTULO_NATUREZA, ROTULO_USO } from '@/modules/categorias/schema'
import { ROTULO_STATUS_POST } from '@/modules/cronograma/schema'
import {
  ROTULO_CENARIO_CUSTO,
  ROTULO_FORMA_PAGAMENTO,
  ROTULO_STATUS_PAGAMENTO,
  ROTULO_TIPO_VALOR,
} from '@/modules/custos/schema'
import { ROTULO_GRUPO, ROTULO_MOVIMENTO, ROTULO_UNIDADE } from '@/modules/estoque/schema'
import * as servicoDeEstoque from '@/modules/estoque/service/estoque.service'
import { ROTULO_STATUS } from '@/modules/eventos/schema'
import { ROTULO_TIPO } from '@/modules/pessoas/schema'
import { ROTULO_CENARIO_RECEITA } from '@/modules/receitas/schema'
import type { CustoVisivel } from '@/modules/custos/types'
import type { EventoNaLista } from '@/modules/eventos/types'
import type { PostVisivel } from '@/modules/cronograma/types'
import type { ReceitaVisivel } from '@/modules/receitas/types'
import { dataParaCsv, nomeDeArquivo, planilha, valorParaCsv } from '../domain/csv'

export interface ZipExportado {
  nome: string
  bytes: Uint8Array
}

const simNao = (valor: boolean) => (valor ? 'Sim' : 'Não')
const dinheiro = (centavos: number | null) => (centavos === null ? '' : valorParaCsv(centavos))
const dia = (dataISO: string | null) => (dataISO ? dataParaCsv(dataISO) : '')


/** Só o que foi DIGITADO no evento: totais e médias são conta, e a conta se refaz. */
function eventoDigitado(evento: EventoNaLista) {
  return {
    id: evento.id,
    nome: evento.nome,
    status: evento.status,
    dataInicio: evento.dataInicio.toISOString(),
    dataFim: evento.dataFim.toISOString(),
    localId: evento.localId,
    localNome: evento.localNome,
    capacidade: evento.capacidade,
    publicoPagante: evento.publicoPagante,
    publicoCortesia: evento.publicoCortesia,
    observacoes: evento.observacoes,
    cor: evento.cor,
    arquivado: evento.arquivado,
  }
}

export async function exportarOrganizacao(): Promise<ZipExportado> {
  const contexto = await contextoComPermissao('exportar_organizacao')
  const fuso = contexto.timezone

  const [eventos, pessoas, categorias, locais, canais, recorrentes, estoque, pagamentosFixos] = await Promise.all([
    servicoDeEventos.listar({ incluirArquivados: true }),
    servicoDePessoas.listar({ incluirInativas: true }),
    servicoDeCategorias.listar({ incluirInativas: true }),
    servicoDeLocais.listar({ incluirInativos: true }),
    servicoDeCanais.listar({ incluirInativos: true }),
    servicoDeRecorrentes.listar({ incluirInativos: true }),
    servicoDeEstoque.paraExportacao(),
    servicoDeRecorrentes.listarPagamentos(),
  ])
  const nomeDoItem = new Map(estoque.itens.map((item) => [item.id, item]))
  const nomeDoFixo = new Map(recorrentes.map((custo) => [custo.id, custo.descricao]))

  // Um evento por vez: cada leitura abre a própria transação, e uma organização
  // com duzentas festas não precisa de seiscentas conexões ao mesmo tempo.
  type DoEvento = {
    evento: EventoNaLista
    custos: CustoVisivel[]
    receitas: ReceitaVisivel[]
    posts: PostVisivel[]
  }
  const detalhes: DoEvento[] = []
  for (const evento of eventos) {
    const [custos, receitas, cronograma] = await Promise.all([
      servicoDeCustos.listarDoEvento(evento.id),
      servicoDeReceitas.listarDoEvento(evento.id),
      servicoDeCronograma.doEvento(evento.id),
    ])
    detalhes.push({ evento, custos, receitas, posts: cronograma.posts })
  }

  const nomeDoCanal = new Map(canais.map((canal) => [canal.id, canal.nome]))
  const custos = detalhes.flatMap((d) => d.custos.map((custo) => ({ ...custo, evento: d.evento })))
  const receitas = detalhes.flatMap((d) =>
    d.receitas.map((receita) => ({ ...receita, evento: d.evento })),
  )
  const posts = detalhes.flatMap((d) => d.posts.map((post) => ({ ...post, evento: d.evento })))

  const diaDoEvento = (evento: EventoNaLista) =>
    dataParaCsv(dataISODeInstante(evento.dataInicio, fuso))

  const arquivos = [
    {
      nome: 'eventos.csv',
      conteudo: planilha(eventos, [
        ['Evento', (e) => e.nome],
        ['Data', (e) => diaDoEvento(e)],
        ['Início', (e) => formatarHora(e.dataInicio, fuso)],
        ['Fim', (e) => formatarHora(e.dataFim, fuso)],
        ['Situação', (e) => ROTULO_STATUS[e.status]],
        ['Local', (e) => e.localNome],
        ['Capacidade', (e) => e.capacidade],
        ['Pagantes', (e) => e.publicoPagante],
        ['Cortesias', (e) => e.publicoCortesia],
        ['Receita prevista', (e) => valorParaCsv(e.orcado.receitaBruta)],
        ['Custo previsto', (e) => valorParaCsv(e.orcado.custoTotal)],
        ['Resultado previsto', (e) => valorParaCsv(e.orcado.resultado)],
        ['Receita apurada', (e) => (e.temRealizado ? valorParaCsv(e.realizado.receitaBruta) : '')],
        ['Custo apurado', (e) => (e.temRealizado ? valorParaCsv(e.realizado.custoTotal) : '')],
        ['Resultado apurado', (e) => (e.temRealizado ? valorParaCsv(e.realizado.resultado) : '')],
        ['Arquivado', (e) => simNao(e.arquivado)],
        ['Observações', (e) => e.observacoes],
      ]),
    },
    {
      nome: 'custos.csv',
      conteudo: planilha(custos, [
        ['Evento', (c) => c.evento.nome],
        ['Data do evento', (c) => diaDoEvento(c.evento)],
        ['Categoria', (c) => c.categoriaNome],
        ['Descrição', (c) => c.descricao],
        ['Pessoa', (c) => c.pessoaNome],
        ['Tipo', (c) => ROTULO_TIPO_VALOR[c.tipoValor]],
        [
          ROTULO_CENARIO_CUSTO.orcado,
          (c) => (c.tipoValor === 'percentual' ? '' : valorParaCsv(c.valorOrcadoCentavos)),
        ],
        ['Percentual', (c) => (c.tipoValor === 'percentual' ? formatarPercentual(c.percentualBps) : '')],
        [ROTULO_CENARIO_CUSTO.realizado, (c) => dinheiro(c.valorRealizadoCentavos)],
        ['Situação', (c) => ROTULO_STATUS_PAGAMENTO[c.statusPagamento]],
        ['Pago', (c) => dinheiro(c.valorPagoCentavos)],
        ['Vencimento', (c) => dia(c.dataVencimento)],
        ['Data do pagamento', (c) => dia(c.dataPagamento)],
        ['Forma de pagamento', (c) => (c.formaPagamento ? ROTULO_FORMA_PAGAMENTO[c.formaPagamento] : '')],
        ['Comprovante', (c) => c.comprovanteNome],
      ]),
    },
    {
      nome: 'receitas.csv',
      conteudo: planilha(receitas, [
        ['Evento', (r) => r.evento.nome],
        ['Data do evento', (r) => diaDoEvento(r.evento)],
        ['Categoria', (r) => r.categoriaNome],
        ['Descrição', (r) => r.descricao],
        ['Canal', (r) => (r.canalId ? nomeDoCanal.get(r.canalId) : '')],
        ['Bilheteria', (r) => simNao(r.ehBilheteria)],
        [ROTULO_CENARIO_RECEITA.orcado, (r) => valorParaCsv(r.valorPrevistoCentavos)],
        [ROTULO_CENARIO_RECEITA.realizado, (r) => dinheiro(r.valorRealizadoCentavos)],
        ['Previsão de recebimento', (r) => dia(r.recebeEm)],
        ['Caiu em', (r) => dia(r.recebidoEm)],
        ['Comprador', (r) => r.comprador],
        ['Anotação', (r) => r.observacoes],
      ]),
    },
    {
      nome: 'custos-fixos.csv',
      conteudo: planilha(recorrentes, [
        ['Descrição', (r) => r.descricao],
        ['Categoria', (r) => r.categoriaNome],
        ['Valor mensal', (r) => valorParaCsv(r.valorCentavos)],
        ['Dia do vencimento', (r) => r.diaVencimento],
        ['Desde', (r) => dia(r.vigenciaInicio)],
        ['Até', (r) => dia(r.vigenciaFim)],
        ['Ativo', (r) => simNao(r.ativo)],
      ]),
    },
    {
      // O livro inteiro: é o único lugar que diz quando e como cada parte foi paga.
      nome: 'pagamentos.csv',
      conteudo: planilha(
        [
          ...custos.flatMap((custo) =>
            custo.pagamentos.map((pagamento) => ({
              ...pagamento,
              conta: custo.descricao,
              origem: custo.evento.nome,
              mes: '',
            })),
          ),
          ...pagamentosFixos.map((pagamento) => ({
            ...pagamento,
            conta: nomeDoFixo.get(pagamento.custoRecorrenteId) ?? 'custo fixo excluído',
            origem: 'Custo fixo',
            mes: pagamento.competencia.slice(0, 7),
          })),
        ],
        [
          ['Conta', (p) => p.conta],
          ['Evento ou origem', (p) => p.origem],
          ['Mês do custo fixo', (p) => p.mes],
          ['Valor', (p) => valorParaCsv(p.valorCentavos)],
          ['Dia', (p) => dia(p.dia)],
          ['Forma', (p) => (p.forma ? ROTULO_FORMA_PAGAMENTO[p.forma] : '')],
          ['Encerrou a conta', (p) => simNao(p.quita)],
        ],
      ),
    },
    {
      nome: 'pessoas.csv',
      conteudo: planilha(pessoas, [
        ['Nome', (p) => p.nome],
        ['Tipo', (p) => p.tipos.map((tipo) => ROTULO_TIPO[tipo]).join(', ')],
        ['Telefone', (p) => p.telefone],
        ['E-mail', (p) => p.email],
        ['Instagram', (p) => p.instagram],
        ['Chave Pix', (p) => p.chavePix],
        ['Valor padrão', (p) => dinheiro(p.valorPadraoCentavos)],
        ['Ativa', (p) => simNao(p.ativo)],
        ['Observações', (p) => p.observacoes],
      ]),
    },
    {
      nome: 'categorias.csv',
      conteudo: planilha(categorias, [
        ['Nome', (c) => c.nome],
        ['Natureza', (c) => ROTULO_NATUREZA[c.natureza]],
        ['Uso', (c) => ROTULO_USO[c.uso]],
        ['Bilheteria', (c) => simNao(c.ehBilheteria)],
        ['Ativa', (c) => simNao(c.ativo)],
      ]),
    },
    {
      nome: 'locais.csv',
      conteudo: planilha(locais, [
        ['Nome', (l) => l.nome],
        ['Endereço', (l) => l.endereco],
        ['Capacidade', (l) => l.capacidade],
        ['Ativo', (l) => simNao(l.ativo)],
        ['Observações', (l) => l.observacoes],
      ]),
    },
    {
      nome: 'canais.csv',
      conteudo: planilha(canais, [
        ['Nome', (c) => c.nome],
        ['Tipo', (c) => ROTULO_TIPO_CANAL[c.tipo]],
        ['Taxa', (c) => formatarPercentual(c.taxaBps)],
        ['Instagram', (c) => c.instagram],
        ['Telefone', (c) => c.telefone],
        ['Ativo', (c) => simNao(c.ativo)],
      ]),
    },
    {
      nome: 'divulgacao.csv',
      conteudo: planilha(posts, [
        ['Evento', (p) => p.evento.nome],
        ['Dia', (p) => dataParaCsv(p.dia)],
        ['Hora', (p) => formatarHora(p.dataHora, fuso)],
        ['Canal', (p) => p.canalNome],
        ['Título', (p) => p.titulo],
        ['Situação', (p) => ROTULO_STATUS_POST[p.status]],
        ['Observação', (p) => p.observacao],
      ]),
    },
    {
      nome: 'estoque.csv',
      conteudo: planilha(estoque.itens, [
        ['Item', (i) => i.nome],
        ['Grupo', (i) => ROTULO_GRUPO[i.grupo]],
        ['Saldo', (i) => i.saldo],
        ['Unidade', (i) => ROTULO_UNIDADE[i.unidade].um],
        ['Mínimo', (i) => i.estoqueMinimo],
        ['Preço de referência', (i) => dinheiro(i.custoReferenciaCentavos)],
        ['Ativo', (i) => simNao(i.ativo)],
      ]),
    },
    {
      nome: 'movimentos-de-estoque.csv',
      conteudo: planilha(estoque.movimentos, [
        ['Dia', (m) => dataParaCsv(m.dia)],
        ['Item', (m) => nomeDoItem.get(m.itemId)?.nome],
        ['Movimento', (m) => ROTULO_MOVIMENTO[m.tipo]],
        ['Quantidade', (m) => m.quantidade],
        ['Festa', (m) => m.eventoNome],
        ['Observação', (m) => m.observacao],
        ['Quem lançou', (m) => m.autorNome],
      ]),
    },
  ]

  const nomeDaOrganizacao = contexto.nomeFantasia ?? contexto.nomeOrganizacao
  const agora = new Date()
  const hoje = dataISODeInstante(agora, fuso)

  const dados = {
    formato: 'exportacao-da-organizacao',
    versao: 1,
    exportadoEm: agora.toISOString(),
    dinheiro: 'centavos inteiros (12345 = R$ 123,45); percentual em pontos-base (1000 = 10%)',
    organizacao: { nome: nomeDaOrganizacao, fusoHorario: fuso },
    pessoas,
    categorias,
    locais,
    canais,
    custosFixos: recorrentes,
    pagamentosDeCustosFixos: pagamentosFixos,
    estoque,
    eventos: detalhes.map((d) => ({
      ...eventoDigitado(d.evento),
      custos: d.custos,
      receitas: d.receitas,
      divulgacao: d.posts,
    })),
  }

  const leiaMe = [
    `Dados de ${nomeDaOrganizacao}, exportados em ${dataParaCsv(hoje)}.`,
    '',
    'As planilhas (.csv) abrem com duplo clique no Excel ou no Google Planilhas:',
    'eventos, custos, receitas, custos fixos, pessoas, categorias, locais, canais, divulgação',
    'e estoque (o saldo de cada item e todos os movimentos).',
    'Valores em reais, no formato 1.234,56.',
    '',
    'O arquivo dados.json tem tudo, junto, para outro sistema importar.',
    'Nele, dinheiro vai em centavos inteiros (12345 = R$ 123,45) e percentual em',
    'pontos-base (1000 = 10%), exatamente como estava guardado.',
    '',
    'Não vão aqui: o registro de atividade, as imagens (logo e cartazes) e os dados de',
    'login da equipe.',
    '',
  ].join('\r\n')

  const bytes = montarZip(
    [
      { nome: 'leia-me.txt', conteudo: leiaMe },
      ...arquivos,
      { nome: 'dados.json', conteudo: JSON.stringify(dados, null, 2) },
    ],
    agora,
  )

  // O mesmo nome sem acento nem símbolo do CSV do evento, com outra extensão.
  return { nome: `dados-${nomeDeArquivo(nomeDaOrganizacao, hoje).replace(/\.csv$/, '.zip')}`, bytes }
}
