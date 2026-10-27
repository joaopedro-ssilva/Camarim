# Auditoria de produto

Feita em 2026-10-26, sobre o código em `main` (commit `0edbfa0`). **Nenhuma linha de código foi
alterada para produzir este documento.**

Ela responde três perguntas do dono do produto: o que está sólido e fica, o que dá para
simplificar, e o que dá para acrescentar. E responde uma quarta, que apareceu no meio: **de quem
é este produto** — porque quase toda decisão de simplificação depende de qual produtor está
olhando a tela.

**O que é medida e o que é opinião.** As seções 1 a 3 são contagem: colunas, campos e palavras
que estão no código, verificáveis pelos caminhos citados. As seções 4 a 10 são análise e
recomendação minha, e cada uma diz o que depende de decisão sua. Onde eu chutei, está escrito
que é chute.

---

## 1. O inventário: o que o sistema pede hoje

### Telas

9 rotas de aplicação (`/` landing, Início, Eventos, Evento, Comparativo, Mensal, 4 de
Cadastros, Configurações) e **6 abas dentro de um evento**: Custos, Receitas, Contas a pagar,
Vendas externas, Divulgação, Ponto de equilíbrio.

### A linha de custo, que é o coração do sistema

Uma linha de custo tem **8 colunas de dado** na grade (`grade-de-custos.tsx:433-447`):

| Coluna | O que é | Obrigatório ao criar? |
|---|---|---|
| Descrição | texto livre | **sim** |
| Categoria | escolha | **sim** |
| Pessoa | escolha, opcional | não |
| Tipo | valor fixo ou % da receita | não (padrão: fixo) |
| Vence | data | não |
| Previsto | dinheiro | não (padrão: 0) |
| Pago | dinheiro | não |
| Situação | chip calculado | — |

E a tabela `custo_evento` guarda **mais cinco campos que a grade não mostra**: `valor_pago_centavos`,
`status_pagamento`, `data_pagamento`, `forma_pagamento` e `comprovante_nome`
(`src/db/schema/evento.ts:88-140`).

### A linha de receita

6 colunas: Descrição, Categoria, Parte da receita, Esperado, Recebido, Situação. Mais
`comprador`, `observacoes` e `canal_id`, que só aparecem na aba Vendas externas.

### Cadastros

4 telas, com 8, 5, 6 e 6 campos (pessoas, categorias, locais, canais). Uma organização nova
nasce com **14 categorias e 4 canais** prontos (`organizacao.service.ts:22-41`) — decisão boa,
registrada na seção 4.

---

## 2. O achado central: "Pago" significa duas coisas na mesma tela

Isto não é opinião de design. É um **defeito de vocabulário**, e ele explica sozinho boa parte
da sensação de complexidade.

Na tela de um evento, ao mesmo tempo:

- O resumo do topo escreve **"R$ X pago"**, e esse número é a soma de `valor_pago_centavos` —
  o dinheiro que **saiu do caixa** (`visao-do-evento.tsx:132` e `:516`).
- A coluna da grade logo abaixo se chama **"Pago"**, e mostra `valor_realizado_centavos` — que
  significa **quanto o custo acabou sendo**, não quanto foi pago
  (`grade-de-custos.tsx:444`, `custos/schema.ts:149-150`).

São dois números diferentes, com a mesma palavra, a dois centímetros um do outro. Um cachê de
R$ 1.200 combinado e pago pela metade mostra "600 pago" no resumo e "1.200" na coluna "Pago".

**Onde isto nasceu:** a coluna se chamava "Realizado" e foi renomeada para "Pago" porque
"orçado/realizado" é vocabulário de contabilidade — a decisão está comentada no código e estava
certa. O que não foi previsto é que, depois, o pagamento parcial trouxe um segundo campo que é
*de verdade* o valor pago, e as duas coisas passaram a disputar a mesma palavra.

### O mesmo problema, em escala: três vocabulários para um conceito

A mesma dupla de ideias ("o que eu planejei" × "o que aconteceu") é escrita com **três pares de
palavras diferentes**, dependendo da tela:

| Tela | Planejado | Aconteceu |
|---|---|---|
| Início | Orçado | Apurado |
| Custos (aba do evento) | Previsto | Pago |
| Receitas (aba do evento) | Esperado | Recebido |

Verificado por busca em todo o `src/components`. A landing page usa "Orçado/Apurado", e o banco
usa `orcado`/`realizado`.

O percurso de um usuário novo é: o Início diz "Orçado contra Apurado", ele clica no evento, a
aba de custos diz "Previsto contra Pago", ele clica em Receitas e lê "Esperado contra Recebido".
**Três vezes a mesma pergunta — "qual desses dois é o de verdade?" — com palavras novas em cada
tela.** Nenhuma delas está errada isolada; juntas, impedem o conceito de assentar.

**Recomendação:** escolher UM par e usá-lo em toda a aplicação, inclusive no Início. Minha
sugestão é **"Previsto" × "Pago"** para custo e **"Previsto" × "Recebido"** para receita —
mantendo "Previsto" como a palavra única do lado do plano, que é onde a confusão mora. E
renomear a coluna de hoje chamada "Pago" para o que ela é: **"Valor final"**. Custo: zero
migração, é rótulo. O nome das colunas do banco continua `orcado`/`realizado` — já é a convenção
documentada e trocar nome de coluna não compra nada.

---

## 3. Três dinheiros por linha, e quando cada um existe

Uma linha de custo guarda três valores de dinheiro:

1. **Previsto** (`valor_orcado_centavos`) — o que você planejou gastar.
2. **Valor final** (`valor_realizado_centavos`) — quanto o custo acabou sendo.
3. **Pago** (`valor_pago_centavos`) — quanto saiu do caixa.

Os três são conceitualmente distintos e há casos reais em que diferem: você orçou R$ 1.000 para
o DJ, fechou em R$ 1.200, e pagou R$ 600 de sinal. Previsto 1.000, final 1.200, pago 600.

**Mas esse caso é raro, e os três campos cobram preço em toda linha, inclusive nas comuns.** Na
maioria das linhas o valor final é igual ao previsto e o pago é igual ao final — ou seja, o
usuário digita o mesmo número até três vezes, ou deixa dois campos vazios e fica sem saber se
isso é um problema.

**Dois campos cobririam quase tudo:** "quanto é" e "quanto já paguei". O terceiro só se justifica
para quem planeja orçamento antes — e esse é exatamente o recorte que separa seus perfis de
usuário (seção 8). **Isto é a decisão de produto mais importante deste documento**, e está na
seção 6 como um modo que se liga e desliga, não como uma coluna que some para todos.

### Colunas que quase sempre estão vazias

- **"Parte da receita"** (grade de receitas, 11rem de largura): mostra "Conta no ticket médio"
  nas linhas de bilheteria e **nada** em todas as outras (`grade-de-receitas.tsx:723`). Numa
  festa típica, uma linha preenchida e cinco vazias. É uma legenda ocupando uma coluna.
- **Pessoa** (grade de custos, 12rem): preenchida em custo de DJ e de equipe; vazia em estrutura,
  bebida, taxas.
- **Tipo** (fixo × % da receita): a opção "percentual" existe para cachê com porcentagem da
  bilheteria, que é real, mas é minoria das linhas.
- **Comprovante**: a coluna existe no banco, a tela grava o nome do arquivo e **a URL fica sempre
  nula** — upload está fora do escopo. Hoje é um campo que aceita dado e não guarda o arquivo.
- **Taxa do canal** (`canal.percentual_taxa`): preenchível, documentada como "não entra no
  resultado". É decoração até alguém decidir o que ela faz.

---

## 4. O que está sólido e deve ficar

Isto não é cortesia: são decisões que eu tentaria replicar em outro projeto.

**Produto**

- **Duplicar evento.** É a feature não-cortável e foi antecipada de propósito. Para quem faz a
  mesma festa toda semana, é a diferença entre usar e abandonar o sistema.
- **Bilheteria é propriedade da CATEGORIA, não do lançamento.** Antes havia um checkbox em cada
  receita e o dono do produto perguntou por que precisava repetir aquilo. A correção tirou uma
  coluna da grade e um clique de cada lançamento. **É o padrão que o resto desta auditoria
  repete:** quando um atributo é sempre o mesmo para um tipo de coisa, ele pertence ao cadastro.
- **Categorias e canais prontos na organização nova.** Organização vazia obrigaria a cadastrar
  oito categorias antes do primeiro custo, e o comentário no código diz a verdade: "ele vai
  desistir antes".
- **Cor derivada do nome, ignorando dígitos.** "Sexta Baile · edição 14" e "edição 15" dividem a
  cor. É o único lugar do sistema que entende que existe uma *série* de festas — e isso aponta
  uma lacuna (seção 9).
- **Contas a pagar organizada por vencimento, com categoria como filtro e não como pasta.** A
  tela é fila de pagamento; agrupar por categoria substituiria a urgência pela ordem dos grupos.
- **Chips de situação que explicam.** "Sem valor" para a linha que existe no orçamento mas não
  tem número é exatamente o que o produtor caça antes da festa.
- **Divulgação é calendário de meses navegável**, não grade de uma semana. Isso já serve uma
  campanha de festival de três meses — eu esperava que não servisse e estava errado.

**Técnico**

- **Duas camadas de isolamento entre organizações** (filtro na aplicação + RLS forçado no banco),
  com teste de integração bloqueante. Provado no Neon: a aplicação vê 0 eventos sem organização
  definida e 14 com.
- **Dinheiro em centavos inteiros, sempre.** Nunca vai dar diferença de arredondamento.
- **Cálculo em funções puras compartilhadas** entre servidor e cliente. O total na tela não pode
  divergir do total do relatório, porque é o mesmo código.
- **Sem spinner depois do primeiro carregamento**, com mutação otimista. É o requisito que
  reprovou o sistema anterior do cliente, e está cumprido.

---

## 5. O que dá para simplificar sem decidir nada de produto

Ordenado pelo que entrega mais clareza por unidade de risco. Nenhum destes muda regra de
negócio, tabela ou cálculo.

1. **Unificar o vocabulário de cenário** (seção 2). Um par de palavras em toda a aplicação, e a
   coluna "Pago" vira "Valor final". É troca de rótulo.
2. **Matar a coluna "Parte da receita"** e mover "Conta no ticket médio" para uma legenda ao lado
   do nome da categoria, onde a informação de fato mora. A grade perde uma coluna e nenhuma
   informação.
3. **Esconder o comprovante enquanto não houver upload.** Campo que aceita o nome do arquivo e
   não guarda o arquivo ensina o usuário a confiar em algo que não existe. A coluna no banco pode
   ficar; a tela, não.
4. **Esconder a taxa do canal** até ela entrar em alguma conta, pelo mesmo motivo.
5. **"Pessoa" e "Tipo" saem da grade e vão para a linha expandida.** São campos de minoria
   ocupando 24rem de largura permanente em todas as linhas. Isso é desenho, não dado — mas
   depende de medir, pela regra da seção 8 do CLAUDE.md.
6. **Um lugar só para explicar o conceito.** Hoje não existe nenhum texto na aplicação que diga
   o que é previsto × pago. A explicação está em comentário de código. Um parágrafo curto na
   primeira visita de cada aba resolve mais que qualquer renomeação.

---

## 6. Módulos: o que dá para desligar de verdade

Sua ideia de escolher os módulos ativos é boa e eu recomendo seguir. Mas **"módulo" não é a
mesma coisa em todos os casos**, e misturar os dois tipos abaixo é o caminho mais curto para um
sistema instável.

**Tipo A — tela que só lê.** Desligar é esconder. Nenhum número de outra tela muda. Risco quase
zero.

**Tipo B — campo que alimenta soma.** Desligar exige decidir qual número passa a valer. Risco
real: um resumo que soma diferente do que soma hoje, sem ninguém perceber.

| Feature | Tipo | O que acontece ao desligar |
|---|---|---|
| **Divulgação** (campanha e posts) | A | Nada. Módulo próprio, tabelas próprias, zero dinheiro. O mais limpo de todos. |
| **Mensal / custos fixos** | A | Nada. Alimenta só a própria tela. |
| **Comparativo** | A | Nada. Só lê eventos. |
| **Ponto de equilíbrio** | A | Nada — e leva embora os campos "Capacidade" e a marca de bilheteria, que existem para ele. |
| **Vendas externas** | A | A aba some; o dinheiro continua em Receitas, porque é o mesmo dado. Mas "comprador" e "anotação" precisam de outro lugar — hoje só se digitam ali. |
| **Contas a pagar** | A/B | A aba some e o indicador "A pagar em aberto" do Início perde sentido. Quem desliga isto está dizendo "pago na hora e não controlo vencimento". |
| **Pessoa no custo** | A | Nada. FK opcional. |
| **Imposto** | B | Vai a zero e sai da tela. Receita líquida passa a ser igual à bruta em toda a aplicação. Correto para quem não emite nota. |
| **Pagamento parcial** | B | Vira caixa de marcar: pago ou não. "Em aberto" deixa de ser devido − pago e volta a ser o valor cheio. |
| **Orçamento** (previsto × final) | **B, o mais pesado** | Veja abaixo. |

### Orçamento não é módulo, é modo — e é a decisão principal

Desligar "orçamento" afeta: o Início (Orçado × Apurado), o comparativo, o ponto de equilíbrio, a
exportação CSV e os dois totais de cada grade. **Não é esconder uma tela: é decidir que número
alimenta todos os resumos do sistema.**

Com orçamento **desligado**, a linha de custo fica assim: uma coluna **"Valor"** e uma caixa
**"pago"**. Dois campos, não três. E todos os resumos passam a somar o valor único — o que é
exatamente certo para quem não planeja antes.

Com orçamento **ligado**, continua como hoje, e é aí que o segundo valor do produto (histórico
comparável) existe.

**Minha recomendação:** fazer deste um ajuste por organização, guardado em `perfil_organizacao`,
que **esconde, nunca apaga**. Esconder é reversível e não toca no modelo de dados: quem desligar
o orçamento e religar seis meses depois encontra os números que digitou. Apagar coluna por
configuração é o tipo de dívida que a especificação manda evitar.

**O que eu não recomendo:** um sistema genérico de chaves de funcionalidade. São 8 telas e cerca
de 10 chaves possíveis — testar as combinações é um problema maior que o que elas resolvem. Uma
lista fixa de ajustes em Configurações, lida em um lugar só, resolve igual e cabe na cabeça.

---

## 7. Onboarding: as perguntas que de fato mudam a tela

Hoje a criação de organização pede **um campo: o nome** (`criar-organizacao/page.tsx`, 98 linhas),
e por trás cria 14 categorias e 4 canais. É curto, o que é bom, mas não aprende nada sobre quem
chegou — e por isso todo mundo recebe a mesma tela com todas as abas.

Seis perguntas decidem quase tudo, e **cada uma tem uma consequência visível** — o que é o
critério para uma pergunta merecer existir:

| Pergunta | O que ela liga ou desliga |
|---|---|
| Quantas festas por mês? (1 · 2 a 4 · 5+ · 1 ou 2 por ano) | Comparativo, e o peso de duplicar evento |
| O local é seu ou você aluga? | Cadastro de locais; e, se é seu, aluguel vira custo fixo mensal |
| **Você planeja orçamento antes, ou anota o que gastou?** | **Orçamento: duas colunas de dinheiro ou três** |
| Você vende ingresso? | Ponto de equilíbrio, ticket médio, marca de bilheteria |
| Tem custo fixo mensal? (aluguel, salário, contador) | Mensal e custos recorrentes |
| Quem faz a divulgação? (você · agência · ninguém) | Divulgação |

A terceira é a que resolve a sua queixa original. As outras cinco tiram, somadas, até quatro abas
da tela de um produtor que faz uma festa por mês.

Duas regras para isto não virar um questionário que ninguém termina: **toda resposta tem que ser
mudável depois em Configurações**, e nenhuma pergunta pode bloquear o uso — pular tudo precisa
levar a um sistema funcionando, com o padrão de hoje.

**Explicar o sistema é outro problema, e não se resolve no onboarding.** Texto lido antes de ter
dado na tela não fica. O que funciona é a tela vazia de cada aba dizer o que aquela aba serve —
e isso já existe em parte ("Comece pela bilheteria prevista", na grade de receitas). Ampliar esse
padrão rende mais que um tour de boas-vindas.

---

## 8. As cinco lentes

Para cada perfil: o que ele usaria, o que é informação demais, e o que falta. **O recorte de
mercado está na seção 8.6** — é a parte mais importante desta seção.

### 8.1 Dono de casa noturna (local próprio, festa toda semana)

**Usa:** Mensal como tela principal — é o único perfil para quem o custo fixo é o número que
importa. Receitas de bar. Custos de equipe por noite. Início.

**Informação demais:** cadastro de locais (ele tem um local, sempre o mesmo — o campo é peso
morto em todo evento); ponto de equilíbrio por festa, quando a pergunta dele é fechar o mês;
orçamento previsto × final, porque ele já sabe quanto custa a noite de sexta.

**O que falta, e é grave para ele:** o sistema **não tem o conceito de série**. Ele faz 52
"Sexta Baile" por ano e cada uma é um evento independente, criado por duplicação. Não existe
"a média da Sexta Baile", nem "criar as quatro sextas de novembro", nem uma tela da série. A cor
derivada do nome é o único lugar que sabe que a série existe.

Falta também **custo de equipe que se repete por evento** — hoje ou se duplica o evento ou se
digita de novo. E, mais fundo, **bar não tem estoque nem custo de mercadoria**: a receita do bar
entra, o custo da bebida entra como linha solta, e a margem do bar — que é o número que decide se
a casa vive — não se calcula.

### 8.2 Produtor com uma festa por mês

**Usa:** quatro coisas. Lista de custos, lista de receitas, quanto sobrou, e o que falta pagar.

**Informação demais — este é o perfil que leva o "boom":** 6 abas, 8 colunas na grade, três
dinheiros por linha, imposto, taxa de canal, forma de pagamento, comprovante, ponto de
equilíbrio, comparativo (12 linhas por ano) e mensal (ele não tem custo fixo). **Com as seis
perguntas da seção 7, a tela dele cai para 3 abas e 5 colunas** — e é o mesmo sistema.

**O que falta:** quase nada de feature. Mas falta uma saída: ele normalmente **divide o lucro com
um sócio**, e a única saída do sistema hoje é CSV. Um resumo do evento em uma página, que ele
mande no WhatsApp para o sócio, vale mais para ele do que qualquer aba nova. (Dividir resultado
entre sócios é adjacente a "rateio de custo entre eventos", que está fora do escopo — **é decisão
sua**, e são coisas diferentes.)

### 8.3 Produtor com vários eventos por mês

É para quem o sistema foi desenhado, e é onde ele está mais completo. Usa tudo: duplicar,
comparativo, contas a pagar, orçamento.

**O que falta, e a peça já está metade construída:** **não existe tela de contas a pagar da
organização inteira.** Contas a pagar é uma aba *dentro* de um evento. Quem tem seis festas no mês
precisa abrir seis eventos para saber o que vence quinta-feira.

A rota de API **já existe e já responde sem evento** — `/api/custos/pendencias` devolve a visão
da organização toda (`custos/pendencias/route.ts`: "Sem `eventoId`, é a visão da organização").
Hoje o Início consome dela apenas o total e a contagem de vencidas. **Falta a tela, não o dado.**
É, na minha leitura, a maior lacuna do sistema por valor sobre esforço.

Falta também a série (8.1) e uma agenda de todos os eventos em calendário.

### 8.4 Produtor de festival (uma ou duas vezes por ano)

**Usa:** o orçamento de verdade — é o perfil que mais precisa de previsto × final, porque o ciclo
é de seis meses e o orçamento é aprovado antes. Contas a pagar com vencimento. Muitos
fornecedores. Divulgação longa (que o calendário navegável já atende).

**Informação demais:** comparativo (não há com o que comparar), mensal, duplicar.

**O que falta, e bloquearia o uso:** **parcelas**. Patrocínio que entra em três vezes, fornecedor
com 50% na assinatura e 50% na entrega. Hoje existe pagamento *parcial* — que registra o que já
saiu — mas **não existe pagamento parcelado**, que é agendar o que vai sair e quando. São coisas
diferentes: uma olha para trás, a outra para a frente, e a fila de contas a pagar só funciona com
a segunda.

Falta também **lote de ingresso** (1º lote, 2º lote, pista, VIP), que hoje é uma linha de
bilheteria só, e **dinheiro por dia** num evento de três dias — as datas suportam múltiplos dias,
mas custo e receita não se separam por dia.

### 8.5 Bar sem cara de festa

**Aqui eu recomendo honestidade em vez de esforço.** O modelo é inteiro ancorado em **evento**:
custo e receita são filhos de um evento, com data de início e fim. Um bar que abre de terça a
domingo não tem evento — tem dia. Para usar o sistema, ele teria de criar 26 "eventos" por mês, e
o Comparativo, o ponto de equilíbrio e o duplicar viram ruído.

O que ele quer é receita e custo por **período**, com estoque e margem por produto — que é outro
produto, não um módulo deste.

**Mas existe um recorte vizinho que o sistema serve bem hoje:** o bar que faz **noites temáticas**
("quarta de sertanejo", "sábado de samba"). Esse é o perfil 8.1, e o que falta para ele é a
série, não um modelo novo. **Sugiro mirar nesse recorte e não perseguir o bar de operação
diária** — ele pediria estoque, comanda e fechamento de caixa, três coisas fora do escopo.

### 8.6 O que isto diz sobre o recorte do produto

Os perfis não pedem features diferentes: **pedem quantidades diferentes da mesma tela.**

- A **1 festa/mês** quer 3 abas e 2 valores por linha.
- O **festival** quer todas as abas, 3 valores e parcelas.
- O **multi-evento** quer o que existe, mais uma tela que soma por cima dos eventos.
- A **casa noturna** quer o que existe, mais série e o mês como unidade.

Ou seja: **o eixo que separa seus clientes é quantidade de evento e profundidade de
planejamento** — exatamente os dois eixos das perguntas 1 e 3 do onboarding. Isso é uma boa
notícia: um sistema, um modelo de dados, com quantidade de tela ajustável. Não são quatro
produtos.

---

## 9. O que dá para acrescentar, em ordem de valor sobre esforço

1. **Fila de pagamento da organização inteira** (perfil 8.3). A API já existe e já responde sem
   evento; falta a tela. Mais valor por esforço no sistema todo.
2. **Resumo do evento em uma página** (perfil 8.2). Uma saída legível para mandar ao sócio. O CSV
   de hoje serve para conferir com o extrato, não para mostrar a alguém.
3. **Série de eventos** (perfis 8.1 e 8.3). A entidade que falta. Daria "criar as 4 sextas de
   novembro", "média da Sexta Baile" e um lar para o custo que se repete toda semana. **É a maior
   das adições e pede desenho antes de código** — e a cor derivada por nome mostra que a ideia já
   está meio presente no sistema.
4. **Parcelas** (perfil 8.4). Agendar o que vai sair, não registrar o que saiu. Sem isso, festival
   não usa a fila de contas a pagar.
5. **Lote de ingresso** (perfil 8.4), se festival entrar no recorte.
6. **Margem do bar** (perfil 8.1). Depende de estoque, que está fora do escopo. Fica anotado como
   fronteira, não como tarefa.

---

## 10. O que eu não recomendo

- **Sistema genérico de chaves de funcionalidade.** Seção 6.
- **Apagar as três colunas de dinheiro para todos.** O terceiro valor é o segundo valor do produto
  para dois dos quatro perfis. Esconder por perfil, sim; remover, não.
- **Renomear as colunas do banco** (`orcado`, `realizado`). É convenção documentada, não compra
  clareza nenhuma para o usuário e custa migração.
- **Perseguir o bar de operação diária.** Seção 8.5.
- **Tour de boas-vindas que explica o sistema antes do primeiro dado.** Seção 7.

---

## 11. Ordem sugerida, e o que depende de você

**Pode começar sem decisão nenhuma** (nada muda de regra de negócio):

1. Unificar o vocabulário de cenário e renomear a coluna "Pago" para "Valor final" (seção 2).
2. Tirar a coluna "Parte da receita", o comprovante e a taxa do canal da tela (seção 5).
3. A tela de contas a pagar da organização (seção 9.1).

**Precisa da sua decisão antes de qualquer código:**

| Decisão | Por que é sua |
|---|---|
| O par de palavras definitivo | É a voz do produto |
| Quais ajustes entram em Configurações, e os padrões de cada um | Define o que cada perfil vê |
| Orçamento desligado: duas colunas em vez de três, confirmado? | Muda o que todos os resumos somam |
| O recorte de mercado da seção 8.6 — quais dos quatro perfis você quer servir | Decide 9.3, 9.4 e 9.5 |
| Dividir resultado entre sócios entra no escopo? | Vizinho de um item "fora do escopo" |
| Parcelas entram? | Só vale se festival estiver no recorte |

---

## 12. Duas correcoes, feitas ao implementar

Esta auditoria foi escrita lendo o codigo; a implementacao (2026-10-27) desmentiu dois pontos da
secao 3, e e honesto registrar aqui em vez de deixar o texto errado de pe.

**"Parte da receita" nao esta vazia.** Eu disse que a coluna mostra "Conta no ticket medio" numa
linha e nada nas outras, citando `grade-de-receitas.tsx:723`. Aquela linha e do CARTAO de celular.
Na TABELA, a coluna carrega a barra e o percentual que cada categoria representa da receita, no
cabecalho de grupo — informacao real. Vazia ela fica so no modo "Lista", onde nao ha grupo. Foi la
que ela saiu.

**A taxa do canal nao e decoracao.** Eu a chamei de "preenchivel e nao entra em conta nenhuma".
Ela entra: e somada e exibida como "Taxas e comissoes" do mes na tela de Canais
(`cadastros/canais/page.tsx:48-50`). O que ela nao faz e entrar no resultado do EVENTO. Tira-la
teria destruido uma metrica que funciona; o defeito era a tela nao dizer que o numero e
informativo, e agora ela diz.

As duas tem a mesma licao: **contei coluna lendo o componente de cartao e atribui o resultado a
tabela.** Em grade que tem duas formas, contar numa e falar da outra erra.

---

## 13. Como conferir esta auditoria

Tudo o que as seções 1 a 3 afirmam sai destes lugares:

- Colunas da grade de custos: `src/components/grades/grade-de-custos.tsx:433-447`
- Campos da linha de custo: `src/db/schema/evento.ts:88-140`
- Os dois sentidos de "pago": `src/components/eventos/visao-do-evento.tsx:132` e `:516`,
  contra `src/modules/custos/schema.ts:148-151`
- Os três vocabulários: `inicio/resultado-do-mes.tsx:67,74` · `custos/schema.ts:149-150` ·
  `receitas/schema.ts:72-73`
- Abas do evento: `src/components/eventos/visao-do-evento.tsx:326-412`
- Contas a pagar da organização, já na API: `src/app/api/custos/pendencias/route.ts`
- Cadastros padrão da organização nova: `src/modules/organizacao/service/organizacao.service.ts:22-41`
- Onboarding atual: `src/app/(auth)/criar-organizacao/page.tsx`
