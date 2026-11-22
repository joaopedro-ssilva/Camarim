# Jornadas de produtor

Teste de fluxo feito em 2026-11-22, com o código até a rodada de pagamentos. O objetivo foi usar o
sistema como seis produtores diferentes e anotar onde ele acerta, onde erra e o que falta.

**Como foi feito.** Contas novas no build de produção local, criadas pelas mesmas rotas que a tela
usa, com os valores conferidos por conta feita à mão: **46 conferências, todas certas ao final**.
As telas novas (fila, a receber, arquivados) foram clicadas num navegador real, sem erro de console,
e a auditoria de layout passou nas 7 larguras.

**O que isto não prova.** Nenhum produtor de verdade usou. As dores abaixo são leitura minha a
partir do comportamento do sistema, e a frequência real de cada uma só aparece com o Daniel e com
os próximos clientes. O Estoque entrou só de passagem: a validação dele é a prática com o Daniel.

---

## 1. O que o teste achou e já foi corrigido

| Defeito | Efeito para o produtor | Situação |
|---|---|---|
| **Duplicar evento falhava sempre** | A função central do produto dava erro. Duas consultas estavam quebradas, uma desde a migration 0004. Nenhum teste passava por ali | Corrigido, com teste |
| Cópia perdia o vencimento | Toda conta da festa nova caía em "Sem vencimento" e a fila perdia a ordem de urgência | Corrigido: anda os mesmos dias da festa |
| Custo percentual valia zero na fila e no Início | O total "em aberto" escondia dívida real | Corrigido |
| Quitar percentual não registrava valor | A conta sumia da fila e nada constava como saído do caixa | Corrigido |

---

## 2. As seis jornadas

### Casa noturna, festa toda sexta

Cria a primeira sexta, duplica três vezes, cadastra aluguel e contador.

- **Funciona bem:** duplicar leva custos, receitas e vencimentos. O custo fixo de 2025 não abre a
  fila com vinte meses "vencidos". Pagar o aluguel em duas partes e dispensar um mês funcionam.
- **Dor:** as quatro sextas são eventos soltos. Não existe "a média da Sexta Baile".

### Produtor solo, uma festa por mês

- **Funciona bem:** lança, paga em um clique, desfaz, manda o resumo.
- **Dor:** o resumo diz o lucro, mas não quanto é de cada sócio, que é a pergunta seguinte.

### Festival de dois dias

Sinal de fornecedor, resto na festa, repasse da plataforma em D+30, patrocínio parcelado.

- **Funciona bem:** três pagamentos na mesma conta, cada um com data e forma. Vendido e não recebido
  aparece na fila A receber, e o repasse líquido corrige a receita.
- **Dor:** parcela **futura** não se agenda. Dá para registrar o que saiu, não "50% dia 10 e 50% dia 30".
- **Dor:** a taxa da plataforma é digitada de novo como custo ou some dentro do repasse líquido.

### Festa com promoter comissionado

- **Dor grave, e o número sai errado hoje:** 10% de comissão sobre R$ 10.000 de ingresso deveria dar
  **R$ 1.000**. Numa festa com R$ 20.000 de bar, o sistema calcula **R$ 3.000**, porque todo
  percentual incide sobre a receita inteira. O mesmo vale para taxa de plataforma.

### Evento cancelado com sinal pago

- **Funciona bem:** sai da fila, arquiva, restaura e exclui de vez com confirmação.
- **Dor:** cancelado sai de toda soma. Os R$ 2.000 de sinal que saíram do caixa e os R$ 3.000 de
  pré-venda a devolver somem do Início e do Mensal, e nada lembra do reembolso.

### Sócio com acesso a uma festa só

- **Funciona bem:** vê e paga só a festa dele, não vê custo fixo, não exclui evento.

---

## 3. O que atacar, em ordem

| # | O quê | Por que nessa posição | Tamanho |
|---|---|---|---|
| 1 | **Percentual com base escolhida** (toda a receita, só ingresso, ou um canal) | É o único item em que o sistema mostra **número errado** hoje | M |
| 2 | **Fluxo de caixa dos próximos 30 dias** | Com a pagar e a receber datados, responde "vou ter dinheiro na quinta?". A planilha não faz isso bem, e é o melhor motivo para assinar | P |
| 3 | **Cancelamento com dinheiro** | O que já saiu continua contando no Mensal, com uma lista do que reembolsar | M |
| 4 | **Parcelas agendadas** em custo e receita | O livro de pagamentos deixou isto pequeno. Destrava festival e contrato com fornecedor | M |
| 5 | **Prazo e taxa por canal** | "Plataforma X: D+30, 8%" preenche a data e a taxa sozinho. Depende do item 1 | M |
| 6 | **Divisão entre sócios no resumo** | Barato e vai parar no WhatsApp de quem ainda não usa o sistema | P |
| 7 | **Série de eventos** | Maior ganho para casa noturna, e a maior obra. Já desenhada no Arquivo do roadmap | G |

O item 6 encosta em "rateio", que a especificação deixou de fora. Dividir o **resultado** entre
sócios é diferente de ratear **custo** entre eventos, mas a decisão é do dono do produto.

---

## 4. Os três padrões que apareceram

1. **O produto registra bem o passado e ainda olha pouco para a frente.** Quase toda dor restante é
   sobre o que vai acontecer: parcela, fluxo de caixa, reembolso. É aí que ele deixa de ser uma
   planilha melhor.
2. **Resultado e caixa são coisas diferentes, e agora o sistema sabe disso.** A fila A receber foi o
   primeiro passo. Os itens 2 a 4 são continuação da mesma ideia.
3. **O que mais vende é o que sai do sistema.** Resumo no WhatsApp e cartaz são vistos por sócios e
   parceiros. Isso pesa na análise de freemium (`FREEMIUM.md`).
