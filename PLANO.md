# Plano de trabalho

Ordem derivada da `AUDITORIA-DE-PRODUTO.md` (2026-10-26). A auditoria diz **o que** e **por quê**;
este arquivo diz **em que ordem**, **o que travava o quê** — e agora **o que foi feito**.

**Execução: 2026-10-27.** As fases 0 a 3 estão entregues, mais o item 4.1. O que sobrou está na
seção "O que não foi feito", com o motivo de cada um.

Três regras deste plano, que valeram:

- **Toda entrega passa por `npm run verificar` com saída 0.** Os quatro passos: typecheck, lint,
  testes unitários e isolamento de tenant. Fechou em **158 testes unitários e 20 de isolamento**.
- Item marcado `DECIDIR` foi decidido pela recomendação da auditoria, não adivinhado — cada
  decisão está escrita abaixo, com o raciocínio, e todas são reversíveis num lugar só.
- A ordem respeita dependência real, não preferência.

---

## Fase 0 — Fechar o que ficou aberto · **FEITA**

- [x] **0.1 Teste de isolamento de tenant.** Rodou e passou. A correção do `scripts/migrar.ts`
  (commit `0edbfa0`) está verificada. O conjunto cresceu para 20 casos.

- [ ] **0.2 Girar a senha do `neondb_owner`.** **É SUA, e é a única coisa deste plano que eu não
  posso fazer.** A senha apareceu no chat. No Neon: Roles → neondb_owner → Reset password, e
  atualizar `DATABASE_URL_ADMIN` no `.env.neon.local`. **Não vai na Vercel**, então o site não
  precisa de redeploy. Não é urgente para a demo; é obrigatório antes de dado real.

- [x] **0.3 Os dois achados do Neon, documentados.** DESAFIOS.md 1.41 e CLAUDE.md §5 e §9.
  O `BYPASSRLS` do `neondb_owner` e a região `gru1` da função.

---

## Fase 1 — Clareza, sem mexer em regra de negócio · **FEITA**

- [x] **1.1 Vocabulário unificado.** **Decisão tomada:** o lado do plano tem uma palavra só,
  **"Previsto"**, em toda a aplicação — Início, comparativo, as duas grades, o CSV e a landing.
  O lado do que aconteceu segue o verbo do dinheiro, que é diferente em cada direção: custo se
  **paga**, receita se **recebe**. "Apurado" sobrevive só no resultado de um evento ou mês, onde
  o substantivo é "resultado" — e resultado não se paga nem se recebe.
  Mora em `modules/relatorios/domain/cenario.ts`. Trocar o par é trocar um arquivo.

- [x] **1.2 A coluna "Pago" virou "Valor final".** O defeito central da auditoria. **"Pago" agora
  significa uma coisa só: dinheiro que saiu do caixa.** As duas colunas de dinheiro trocaram de
  largura — medido com Archivo 600 a 11px, "Previsto" pede 5,50rem e "Valor final" 6,77rem. Soma
  zero no `min-width`.

- [x] **1.3 Os três campos — com duas correções à auditoria.**
  - **Comprovante: saiu.** Aceitava o arquivo, validava, gravava o nome e descartava o arquivo.
    A coluna fica no banco e o validador fica no módulo: quando houver upload, a tela volta.
  - **"Parte da receita": a auditoria errou.** Na tabela ela não está vazia — carrega a barra de
    parte no cabeçalho de grupo. Vazia ela fica só no modo "Lista", e é lá que saiu. O
    `min-width` da grade caiu de 68rem para 58rem, que é a soma real das larguras.
  - **Taxa do canal: FICA.** A auditoria a chamou de decoração e estava errada: ela é somada e
    exibida como "Taxas e comissões" do mês na tela de Canais. O defeito era não dizer que é
    informativa. Agora diz, no rótulo e na ajuda do campo.

- [x] **1.4 A explicação dos três dinheiros.** O padrão de tela vazia já estava em nove telas —
  a lacuna real da auditoria §5.6 era outra: **nenhum texto da aplicação explicava previsto ×
  valor final × pago.** Vivia em comentário de código, que serve ao programador e a ninguém mais.
  Agora é nota de pé da grade de custos, no mesmo formato da nota do imposto na de receitas.

---

## Fase 2 — A lacuna com melhor retorno · **FEITA**

- [x] **2.1 Fila de pagamento da organização inteira.** `/a-pagar`, atalho **P**, item na barra
  lateral e, no celular, no lugar de Mensal — pagar conta se faz do telefone, fechar o mês se faz
  sentado.

  A ordem é o vencimento e não se negocia: fila ordenada por outra coisa deixa de ser fila. Por
  isso não há pasta por categoria ali; prazo, festa e categoria entram como filtro.

  A linha da conta e o painel de pagamento saíram para `components/contas/linha-de-conta.tsx`:
  duas telas, **uma** linha. Copiar teria produzido duas telas que registram pagamento de
  maneiras que divergem com o tempo.

  **Um defeito antigo saiu junto:** o cartão "A pagar em aberto" do Início levava para o *próximo
  evento*. Ele soma as contas de todas as festas; mandar para uma delas respondia uma pergunta
  que o cartão não fez. Antes de `/a-pagar` existir não havia destino certo.

---

## Fase 3 — Simplificação por perfil · **FEITA**

- [x] **3.1 Oito ajustes, em `perfil_organizacao`** (migration 0010), todos com padrão `true`.
  **Decisão tomada:** entraram Orçamento, Contas a pagar, Divulgação, Vendas externas, Ponto de
  equilíbrio, Comparativo, Mensal e Pessoa no custo.

  **Imposto ficou de fora, de propósito.** Esconder um imposto que continua entrando em toda soma
  deixa o resultado inexplicável; zerar destrói dado. Quem não emite nota deixa o campo em zero,
  que já é o padrão.

  Cada ajuste morde em todo lugar de uma vez: aba, item de barra lateral, atalho de teclado,
  cartão do Início e a própria rota, que responde `notFound()`. Esconder o item de menu e deixar
  a URL aberta não é esconder.

  Desligar Vendas externas faria o comprador do camarote sumir, porque ele só se digita naquela
  aba. Com ela desligada, ele aparece na grade de receitas, em leitura.

- [x] **3.2 Modo orçamento.** **Decisão tomada, e o desenho ficou mais simples do que o plano
  previa.** Desligado, a linha tem UMA coluna, "Valor" — e **não foi preciso mexer em cálculo
  nenhum**, porque o botão "Pagar" da própria linha já preenchia o valor final com o previsto.

  A tentação era a coluna única escrever os dois campos de uma vez. Seria errado: `temRealizado`
  passaria a ser verdadeiro em toda festa, e uma festa de dezembro apareceria como apurada em
  novembro, em lima, no Início e no comparativo. O risco que o plano temia some junto com isso.

- [x] **3.3 As seis perguntas.** Em `/comecar`, depois de criar a organização — a tela de criação
  continua pedindo um campo, porque seis respostas antes de a conta existir seria pedágio no
  primeiro minuto. O mapa de resposta para ajuste é função pura com teste, e **só desliga, nunca
  liga**: o erro possível vira "mostrar demais", que o usuário percebe e corrige, e não
  "esconder", que ele não percebe.

  Pular nunca bloqueia, e quem fecha o navegador no meio recebe um convite no Início.

---

## Fase 4 — Adições · **4.1 FEITA**

- [x] **4.1 Resumo do evento em uma página.** `/eventos/[id]/resumo`. Imprimir força o tema claro
  antes do `print()`, porque `@media print` não alcança os tokens. Festa cancelada ou em rascunho
  ganha faixa de aviso: a página existe para ser mandada a alguém.

- [ ] **4.2 Série de eventos.** `DECIDIR` — **não começou, e não deveria.**
- [ ] **4.3 Parcelas.** `DECIDIR`.
- [ ] **4.4 Lote de ingresso.** `DECIDIR`.

---

## O que NÃO foi feito, e por quê

**4.2, 4.3 e 4.4 dependem de uma decisão sua que não dá para inferir:** quais dos quatro perfis da
auditoria §8.6 você quer servir. Não é preferência minha — é que cada um deles só vale para um
recorte:

| Item | Só vale se | Tamanho |
|---|---|---|
| **Série de eventos** | casa noturna ou multi-evento entrarem no recorte | A maior das adições. **Pede desenho antes de código**: é entidade nova, com migration, módulo e tela próprios, e muda como o duplicar funciona. |
| **Parcelas** | festival entrar no recorte | Média. Agendar o que VAI sair é outra coisa de registrar o que saiu, e a fila de contas a pagar só funciona com a primeira. |
| **Lote de ingresso** | festival entrar no recorte | Pequena, mas sem sentido fora dele. |

Construir qualquer um deles sem o recorte é apostar trabalho em quem talvez não seja cliente.

**0.2, girar a senha do Neon**, é a única tarefa deste plano que exige acesso que eu não tenho.

---

## O bug que apareceu no meio

Não estava no plano e é o achado mais sério desta rodada: **o fuso horário da organização nunca
chegava à aplicação.**

`getContextoOrg` lia `perfil_organizacao` por `leftJoin` dentro de `semEscopo`. A tabela tem
`organizacao_id`, então o RLS a protege: sem escopo, a policy nega, e um `leftJoin` que não casa
**não levanta erro — devolve NULL em toda coluna, calado**. `contexto.timezone` caía sempre no
padrão e `nomeFantasia` era sempre null.

O cruel: Configurações mostrava o fuso certo, porque ela lê pelo service, que usa `comOrg`.
Gravava certo, exibia certo, e o resto do sistema calculava dia civil em São Paulo. Para uma
produtora em Manaus, a virada do dia e portanto o mês inteiro sairiam deslocados.

Ninguém viu porque o único ambiente de teste é São Paulo, onde o valor certo e o padrão são o
mesmo byte. Corrigido, com teste de integração que trava, e o cenário de teste passou a usar
Manaus. DESAFIOS.md 1.42.

---

## Fora deste plano, de propósito

- **Margem do bar / custo de mercadoria** — depende de estoque, fora do escopo. Fronteira, não
  tarefa.
- **Bar de operação diária** — o modelo é ancorado em evento; ele pediria estoque, comanda e
  caixa. A auditoria §8.5 recomenda não perseguir.
- **Dividir resultado entre sócios** — `DECIDIR`. É vizinho de "rateio de custo entre eventos",
  que está fora do escopo, mas não é a mesma coisa. **O resumo em uma página (4.1) resolve a
  maior parte do que esse pedido queria** — mandar o resultado ao sócio — sem abrir a porta do
  rateio.
- **Sistema genérico de chaves de funcionalidade** — 8 telas e ~10 chaves: testar as combinações
  custa mais do que resolvem. Virou lista fixa, lida num lugar só.

## Pendências antigas, que seguem abertas

De `DESAFIOS.md` 2.19, sem mudança: teste de integração do fluxo de convite (o único fluxo sem
teste), tela de trocar de organização, cronograma sem versão de celular, Sentry sem DSN, e o que
é seu: domínio, remetente verificado no Resend, texto de termos e privacidade, backup e migração
dos dados que o cliente já tem.

---

## As decisões que sobraram para você

| Decisão | Destrava |
|---|---|
| **Quais dos quatro perfis você quer servir** (auditoria §8.6) | 4.2, 4.3 e 4.4 |
| Dividir resultado entre sócios entra no escopo? | item fora do plano — veja se 4.1 já basta |
| Girar a senha do `neondb_owner` | 0.2, e é obrigatório antes de dado real |

As outras — o par de palavras, quais ajustes entram, e o modo orçamento — foram tomadas pela
recomendação da auditoria e estão escritas acima. Todas são reversíveis num arquivo só; se
discordar de alguma, é meia hora de trabalho desfazer.
