# Estoque

> Construído em 2026-11-22 (migration 0018). Este documento diz o que o módulo faz, por que foi
> feito assim, e o que ficou de fora de propósito.

## 1. O problema, do jeito que o produtor vive

Toda festa termina com caixas de bebida que sobraram: 14 garrafas de vodca, 3 fardos de cerveja,
um saco de copos. Isso morava na cabeça de alguém ou numa foto no celular. Na festa seguinte, o
produtor comprava de novo o que já tinha, ou contava com o que achava que tinha e descobria na
sexta à noite que não tinha.

O módulo responde três perguntas, nesta ordem de valor:

1. **"O que eu tenho guardado?"** antes de comprar para a próxima festa.
2. **"Quanto sobrou desta festa?"** no fim da noite, em dois minutos, pelo celular.
3. **"Quanto a festa bebe?"** o consumo de cada edição.

**Não é** gestão de bar: sem PDV, venda por dose, comanda ou ficha técnica de drink.

## 2. Como se usa

| Onde | O que faz |
|---|---|
| **Estoque** (barra lateral, atalho **S**) | Saldo de cada item, abaixo do mínimo, valor parado. Cadastrar item e lançar compra, perda ou contagem. Clicar no item abre o histórico |
| **Evento → ⋯ → Estoque da festa** | A folha: quanto foi levado, quanto sobrou, e o consumo calculado na hora |
| **Evento realizado** | Faixa "Sobrou bebida?" enquanto a folha estiver vazia |
| **Aba Custos de festa futura** | "Antes de comprar bebida, em estoque: 11 garrafas de Vodca…" |
| **Início** | Aviso quando algum item fica abaixo do mínimo que a produtora definiu |
| **Configurações** | Interruptor "Estoque": esconde tudo acima, sem apagar nada |
| **Exportar todos os dados** | Duas planilhas novas (saldo e movimentos), e o estoque no `dados.json` |

## 3. As decisões, e o porquê de cada uma

### 3.1 Estoque é quantidade, não dinheiro

A bebida que sobrou da festa A **não** vira custo da festa B. Três motivos:

- Seria **rateio de custo entre eventos**, que a especificação põe fora do escopo: decidir quanto de
  cada compra pertence a cada festa é contabilidade de custo.
- **DESAFIOS 1.30**: dinheiro novo teria de entrar em seis somas. Esquecer uma esconde dinheiro,
  somar em duas duplica.
- O produtor não precisa disso. Ele quer **comprar menos**, e isso aparece sozinho no custo da festa
  seguinte, sem nenhuma conta nova.

O dinheiro aparece num lugar só: **"Valor parado"**, quantidade × preço de referência, marcado como
estimativa. Nenhuma função de `calculos.ts` lê o estoque, e o resultado das festas não mudou.

### 3.2 Um livro de movimentos, e o saldo é a soma

Não existe coluna "saldo". Cada entrada e saída é uma linha (`movimento_estoque`), com sinal, e o
saldo é a soma. É a mesma razão de "Parcial" ser derivado nos custos: um número guardado ao lado de
outro acaba discordando dele. De brinde, "por que o saldo está assim?" tem resposta linha a linha.

### 3.3 Cinco tipos de movimento

| Tipo | Sinal | Quem lança |
|---|---|---|
| Compra | + | Tela Estoque (o preço informado atualiza a referência do item) |
| Perda ou quebra | − | Tela Estoque |
| Contagem | ± | Tela Estoque: você escreve **o que contou** e o sistema acerta a diferença |
| Levado para festa | − | Folha da festa |
| Sobra de festa | + | Folha da festa |

O banco recusa sinal errado (CHECK): uma "compra" nunca tira garrafa do saldo, nem por bug de tela.

### 3.4 A contagem pede o número da prateleira

Ninguém sabe de cabeça "ajuste de −2". Todo mundo sabe contar. A pessoa digita 12, o servidor calcula
a diferença dentro da transação. Se bateu, nada é gravado.

### 3.5 O saldo nunca fica negativo

Garrafa negativa não existe. Se a conta não fecha, faltou lançar alguma coisa, e a recusa diz quanto
o sistema acha que há: *"há só 6 garrafas de Gin; lance uma compra ou uma contagem antes"*. Cada
escrita **trava o item** até o fim da transação: dois celulares não tiram a mesma garrafa ao mesmo
tempo. Excluir um lançamento do histórico obedece à mesma regra.

### 3.6 A folha da festa corrige, não soma

Cada festa tem no máximo **uma** linha de "levado" e uma de "sobrou" por item (índice único no
banco). Salvar de novo substitui o valor. Sem isso, quem abrisse a folha duas vezes às 4 da manhã
contaria a sobra em dobro. Essa é a única exceção ao "livro não se edita", e a mudança fica no
registro de atividade, com antes e depois.

### 3.7 O consumo não inventa número

Consumo = levado − sobrou. Se sobrou **mais** do que foi levado, parte veio de compra feita direto
para a festa, fora do estoque, e a conta não tem como fechar. A tela não mostra consumo nesse caso,
em vez de mostrar um negativo.

### 3.8 Quantidade inteira

Como dinheiro em centavos. Garrafa aberta é perda ou fica de fora; quem precisa de fração cadastra a
unidade menor (a lata, em vez do fardo).

### 3.9 Três grupos, seis unidades, listas fechadas

Bebida, Descartável e Outros. Garrafa, lata, fardo, caixa, pacote e unidade. O custo de modelar os
três grupos é o mesmo de um só, e copo e pulseira têm exatamente o mesmo problema da bebida.

### 3.10 Um estoque só por organização

Sem separar por depósito ou por casa nesta versão. A maioria guarda num lugar só, e separar muda
toda a tela. Se aparecer o caso, entra como coluna `local_id` no movimento, sem refazer o resto.

### 3.11 Quem pode o quê

| Papel | Vê | Lança |
|---|---|---|
| Dono e gestor | Tudo | Tudo |
| Visualizador | A tela Estoque | Nada |
| Membro por evento, editor | A folha da festa dele, com o saldo real | Só a folha daquela festa |
| Membro por evento, leitor | A folha da festa dele | Nada |

Editor por evento entra porque é quem está lá no fim da noite. O saldo que ele vê vem de uma função
do banco (`saldos_de_estoque()`) que devolve **só o total por item**: somar as linhas que ele
enxerga daria um número errado, e abrir as linhas mostraria compras que não são da conta dele.

### 3.12 Sem sétima aba no evento

O evento já tem seis abas. A folha é um modal, aberto pelo menu ⋯ ou pela faixa "Sobrou bebida?",
que só aparece quando há o que fazer. Os dados já vêm com a página: abrir não mostra carregamento.

### 3.13 Item com histórico não se apaga

Como categoria e local: é **desativado**, e o livro fica. Item sem nenhum lançamento é excluído de
verdade, com "Desfazer".

### 3.14 Duplicar evento não copia a folha

Estoque é coisa física, não plano. A edição nova nasce com a folha vazia.

## 4. Como está no banco

```
item_estoque       o cadastro: nome, grupo, unidade, preço de referência, mínimo, ativo
movimento_estoque  o livro: item, tipo, quantidade com sinal, festa (só uso e sobra), dia, observação
saldos_de_estoque()  a soma por item, da organização da transação
```

Valem as mesmas proteções do resto: RLS forçado, chaves compostas com a organização, registro de
atividade por gatilho e recorte por evento. A chave do movimento para o item é **adiada para o fim
da transação**: com `restrict`, excluir uma organização podia falhar se a cascata apagasse o item
antes dos movimentos.

Código: `modules/estoque/` (regras puras em `domain/estoque.ts`), `components/estoque/`,
`app/(app)/estoque/`, `app/api/estoque/` e `app/api/eventos/[id]/estoque/`.

## 5. O que fica de fora, de propósito

- Valor do estoque no resultado de qualquer festa (3.1).
- Venda de bar, dose, comanda, ficha técnica.
- Equipamento (som, luz, freezer): é patrimônio, não estoque.
- Validade, lote, código de barras, nota fiscal.

## 6. Próximos passos, se o uso pedir

- **Custo com item e quantidade**: comprar 20 garrafas na grade de custos já dá entrada no estoque.
  É o "não digitar duas vezes" aplicado aqui, mas acopla custos e estoque; vale esperar para ver se
  digitar a compra nos dois lugares incomoda de verdade.
- **Consumo por pagante no Comparativo** ("garrafas por pessoa"), quando houver algumas festas com
  a folha preenchida.
- **Estoque por lugar** (3.10).
