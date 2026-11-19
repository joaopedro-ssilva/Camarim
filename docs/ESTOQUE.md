# Estoque — proposta de módulo

> Proposta de 2026-11-19, para decisão do dono do produto. Nada aqui foi construído.
> As perguntas que travam o começo estão na seção 8.

## 1. O problema, do jeito que o produtor vive

Toda festa termina com caixas de bebida que sobraram: 14 garrafas de vodca, 3 fardos de
cerveja, um saco de copos. Hoje isso mora na cabeça de alguém ou numa foto no celular. Na
festa seguinte, o produtor compra de novo o que já tinha — ou conta com o que achava que tinha
e descobre na sexta à noite que não tem.

O módulo existe para responder três perguntas, nesta ordem de valor:

1. **"O que eu tenho guardado?"** — antes de comprar para a próxima festa.
2. **"Quanto sobrou desta festa?"** — no fim da noite, em dois minutos, pelo celular.
3. **"Quanto a festa bebe?"** — consumo por edição, comparável entre edições. É o segundo valor
   do produto (histórico comparável) aplicado à quantidade, e não só ao dinheiro.

**Não é** gestão de bar: sem PDV, sem venda por dose, sem comanda, sem ficha técnica de drink.
Isso continua fora do escopo, como a especificação já diz da bilheteria.

## 2. A decisão que define o resto: estoque é QUANTIDADE, não dinheiro

A tentação é fazer a bebida que sobrou da festa A virar custo da festa B. **Não recomendo**, por
três motivos:

- **É rateio de custo entre eventos**, que a especificação (seção 2) põe fora do escopo. A
  garrafa foi paga na festa A e está no resultado dela; mover o valor para a B é decidir quanto
  de cada compra pertence a cada festa — contabilidade de custo, não gestão de festa.
- **DESAFIOS.md 1.30**: dinheiro novo precisa entrar em seis somas (cartões, comparativo, Início,
  CSV, ponto de equilíbrio, mensal). Esquecer uma esconde dinheiro; somar em duas duplica.
- O produtor não pediu isso. Ele quer **comprar menos** — e isso aparece sozinho no custo da
  festa seguinte, que fica menor porque ele comprou menos. O resultado melhora sem nenhuma conta
  nova.

Então o estoque guarda **unidades**. Dinheiro aparece em UM lugar só, informativo, como a taxa do
canal de venda (DESAFIOS.md 1.37): "valor parado no estoque", quantidade × custo de referência,
na tela do estoque. Esse número **nunca** entra em `calculos.ts`.

## 3. Modelo de dados

Duas tabelas, no padrão de sempre (`organizacao_id`, carimbos, RLS e auditoria por convenção).

```
item_estoque                      o que se guarda (cadastro)
  id, organizacao_id
  nome                text        "Vodca Absolut 1L"
  unidade             text+CHECK  garrafa | lata | fardo | caixa | pacote | unidade
  grupo               text+CHECK  bebida | descartavel | outro
  custo_referencia_centavos bigint null   preço da última compra; só para o "valor parado"
  estoque_minimo      integer null        abaixo disso, "Precisa de atenção" no Início
  ordem, ativo, criado_em, atualizado_em, criado_por, atualizado_por

movimento_estoque                 o livro: cada entrada e saída, nunca editado por cima
  id, organizacao_id
  item_id             uuid        FK composta (item_id, organizacao_id)
  tipo                text+CHECK  compra | sobra | uso | perda | ajuste
  quantidade          integer     com sinal: compra/sobra > 0, uso/perda < 0, ajuste ±
  evento_id           uuid null   FK composta, on delete set null (evento_id)
  dia                 date        dia civil no fuso da organização
  observacao          text null
  criado_em, atualizado_em, criado_por, atualizado_por
```

Por que assim:

- **O saldo é DERIVADO, nunca guardado.** `sum(quantidade) group by item_id`. Um campo "saldo"
  numa coluna seria um segundo número para discordar do livro — o mesmo motivo pelo qual
  "Parcial" é derivado em custos. Com índice em `(organizacao_id, item_id)`, somar alguns
  milhares de movimentos é instantâneo.
- **Livro em vez de "editar a quantidade".** Errou? Lança um ajuste. É o que deixa responder
  "quanto a festa bebeu" e "quem mexeu nisso", e o registro de atividade já cobre o resto.
- **Quantidade inteira**, como dinheiro em centavos. Garrafa aberta é perda ou fica de fora;
  quem precisar de fração cadastra a unidade menor ("dose", "lata").
- **`tipo` em text + CHECK**, a convenção nova (ver docs/MODELAGEM-DO-BANCO.md, item 3).
- **Sem `local_id` na primeira versão.** Estoque em dois lugares (depósito e clube) é real, mas
  é pergunta da seção 8; se for sim, entra como coluna em `movimento_estoque`, e o saldo passa a
  ser por item e local.

Encaixe nas regras que já existem:

- **RLS e auditoria**: automáticos, pela coluna `organizacao_id`.
- **Acesso por evento** (`acesso.sql`): tabela nova que ninguém classificou fica invisível
  para o membro restrito. `item_estoque` entra como cadastro (lê, não edita);
  `movimento_estoque` com `evento_id` segue o papel no evento, e sem evento é só do pleno.
- **Duplicar evento NÃO copia estoque**: é coisa física, não plano.
- **Exportação da organização**: ganha `estoque.csv` (saldo) e `movimentos-de-estoque.csv`.

## 4. Telas

### 4.1 Estoque (rota `/estoque`, na barra lateral em Operação)

Atalho a definir: **E** já é Eventos, e **K** confundiria com Ctrl+K.

Tabela de leitura: item, saldo, unidade, valor parado (neutro, sem cor) e "último movimento".
Item abaixo do mínimo leva etiqueta âmbar. Filtro por grupo em `ControleSegmentado`. Ação
principal (gel lima): **"Registrar movimento"** — um formulário curto com tipo, item, quantidade
e, opcionalmente, o evento. Clicar no item abre o histórico dele (o livro, do mais novo para o
mais velho).

Tela vazia é convite: "Cadastre o que você costuma guardar — bebida, copo, pulseira".

### 4.2 No evento: "Sobrou desta festa"

**O momento que importa é o fim da noite.** Proposta: uma folha curta, que funciona bem no
celular, com uma linha por item já usado antes e um campo de quantidade. Salvar cria um
movimento `sobra` por linha preenchida, ligado ao evento.

Onde mora, sem criar a sétima aba: um cartão no topo de **Contas a pagar** quando o evento está
"realizado" e ainda não tem sobra registrada, e o mesmo convite em "Precisa de atenção" no
Início ("Registre o que sobrou da Sexta Baile · edição 15"). A folha abre num modal. Quem quiser
pode lançar `uso` ali também ("levei 20 garrafas do depósito").

### 4.3 Antes da festa: "Você tem em estoque"

Na grade de custos, ao adicionar uma linha em categoria de bebida, uma dica pequena em texto:
"Em estoque: 14 garrafas de Absolut". É aqui que o módulo devolve dinheiro: o produtor compra
menos. Não há vínculo automático entre o custo e o item (seção 6, fase D).

### 4.4 Consumo por festa (fase C)

Com `uso` e `sobra` ligados ao evento, "consumido = levado − sobrou" por item. No Comparativo,
uma linha a mais quando houver dado: "garrafas por pagante". É o tipo de número que o produtor
leva para negociar com fornecedor.

## 5. Ajuste de tela

Novo interruptor `mostrarEstoque` em `perfil_organizacao` (`lib/ajustes.ts`), pelas regras de
sempre: esconde, nunca apaga; a rota responde `notFound()` desligada; o atalho não se registra.
Sugiro uma sétima pergunta no primeiro acesso: "Sobra bebida de uma festa para a outra?".

## 6. Fases

| Fase | O quê | Tamanho |
|---|---|---|
| A | Tabelas, cadastro de itens, tela Estoque com saldo e "Registrar movimento", histórico do item, ajuste de tela, exportação, testes de isolamento | M |
| B | "Sobrou desta festa" no evento realizado e no Início; dica "em estoque" na grade de custos | M |
| C | Estoque mínimo em "Precisa de atenção"; consumo por festa no Comparativo | P–M |
| D (talvez) | Custo com quantidade e item: comprar 20 garrafas na grade já dá entrada no estoque. Só se a fase B mostrar que digitar a compra duas vezes incomoda — é o "não digitar duas vezes" aplicado aqui, mas acopla custos e estoque | M |

A fase A sozinha já é útil; a B é a que faz o módulo ser usado.

## 7. O que fica de fora, de propósito

- Valor do estoque no resultado de qualquer festa (seção 2).
- Venda de bar, dose, comanda, ficha técnica.
- Equipamento (som, luz, freezer): é patrimônio, não estoque. Se um dia entrar, é outro cadastro.
- Validade e lote de bebida.
- Leitura de código de barras ou nota fiscal.

## 8. Perguntas para decidir antes de começar

1. **Dinheiro só informativo** (seção 2)? Recomendo que sim.
2. **Só bebida, ou também descartável e "outros"** (copo, pulseira, gelo seco)? Recomendo os
   três grupos, porque o custo de modelar é o mesmo.
3. **Um estoque só, ou por lugar** (depósito, cada clube)? Recomendo um só na fase A e coluna de
   local depois, se aparecer o caso.
4. **Quem registra a sobra**: só o pleno, ou também o restrito que é editor daquele evento (o
   barman de confiança)? Recomendo também o editor do evento — é quem está lá no fim da noite.
