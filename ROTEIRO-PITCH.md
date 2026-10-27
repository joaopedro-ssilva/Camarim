# Roteiro de falas — pitch de 5 minutos

Para `camarim-seminario.pptx`, 7 slides. **Tempo total: 5:00.** O vídeo do slide 5 dura
**1:25** e é narrado ao vivo, sem áudio próprio — você fala por cima dele.

**Como usar isto.** O que está em texto normal é para falar. O que está `entre colchetes` é
instrução de palco: quando avançar, para onde apontar, o que fazer com as mãos. Os tempos são
acumulados, para você conferir no relógio.

**Ritmo.** São cerca de 560 palavras de fala em 3 minutos e 35 segundos, fora o vídeo. Isso dá
**155 palavras por minuto**, que é conversa, não leitura. Se você estiver lendo, está rápido
demais. Pausa depois de cada número — número dito correndo não entra.

---

## Slide 1 · Capa — 0:00 a 0:20

> Boa tarde. Eu sou o João Pedro, e isto é o **Camarim**: um sistema de gestão financeira para
> quem produz festa.
>
> Não é bilheteria e não é sistema contábil. Ele responde duas perguntas: **esta festa deu
> lucro, e quanto ainda falta pagar.**
>
> O sistema está publicado e rodando. A demonstração no meio desta apresentação é dele, em
> produção.

`[20 segundos. Não leia o slide — ele já tem seu nome e seu curso. Olhe para a banca.]`

---

## Slide 2 · Problema — 0:20 a 1:05

> A festa acaba e **o resultado dela não existe em lugar nenhum.**
>
> O controle vive em planilha e WhatsApp. Cada festa nova é digitada do zero, mesmo quando
> oitenta por cento do custo se repete da edição anterior: a mesma atração, a mesma equipe, a
> mesma estrutura.
>
> `[aponte a coluna O IMPACTO]`
>
> O efeito é esse: o produtor descobre se a festa fechou no azul **quando já contratou a
> próxima.** Sem histórico comparável, preço de ingresso e cachê são chute.
>
> E não é falta de software no mundo — é que nenhum dos três que existem responde essa pergunta.
> ERP não cabe: é preço e complexidade de indústria para uma equipe de cinco pessoas. Planilha
> não trava erro. E bilheteria resolve a **venda**, não o custo da festa — que é exatamente onde
> o lucro se perde.

`[45 segundos. Se precisar cortar tempo, corte o parágrafo do ERP — mas guarde ele, porque é a
resposta se alguém perguntar "já não existe isso pronto?".]`

---

## Slide 3 · Arquitetura ponta a ponta — 1:05 a 1:45

> `[percorra a régua com o dedo, da esquerda para a direita, uma frase por caixa]`
>
> O caminho de uma requisição: navegador, Next.js, service, banco.
>
> O que importa está no meio. **O identificador da organização nunca vem do cliente** — vem da
> sessão, no servidor. E a transação carrega essa identidade para dentro do Postgres.
>
> A escolha da stack segue daí: **quem guarda a trava é o banco, não o código.** Row Level
> Security vive no Postgres, então um bug de consulta na aplicação não vaza dado de outra
> produtora — a política é avaliada do lado de lá.
>
> E o desempenho é medido, não estimado: **doze a sessenta e quatro milissegundos por rota**,
> autenticação e banco incluídos.

`[40 segundos. Se a banca perguntar de desempenho, a história está logo abaixo, no slide 4.]`

---

## Slide 4 · Onde está a complexidade — 1:45 a 2:30

> Isolar uma produtora da outra é o problema central, e ele tem **duas camadas**: a aplicação
> filtra por organização, e o Postgres recusa a linha por política. A variável que a política
> compara é setada **por transação** — se fosse por conexão, ela vazaria para o pedido seguinte
> pelo pool, e um cliente leria o dado do outro.
>
> `[pausa — aponte A ARMADILHA]`
>
> E aqui está o erro que me custou tempo, porque ele é o que prova a regra.
>
> **RLS não vale para o dono das tabelas.** Eu sabia disso. O que eu não sabia é que o papel
> padrão do provedor de banco vem com `BYPASSRLS` ligado — e papel com `BYPASSRLS` não é
> alcançado nem quando você força a política. Se a aplicação conectasse com ele, as duas camadas
> virariam uma só, em silêncio.
>
> Descobrir isso no deploy foi o que transformou "usar dois papéis" de zelo em **regra**.

`[45 segundos. Este é o slide para gastar tempo: é o que responde "qual é a complexidade técnica
do trabalho". Banca gosta mais de erro explicado do que de acerto declarado.]`

### Se sobrar tempo ou perguntarem "achou mais algum?"

> Achei um pior, e esta semana. O fuso horário da organização **nunca chegava à aplicação**: a
> tabela de perfil também é protegida por RLS, e eu a lia por `LEFT JOIN` fora do escopo. Um
> join que não casa não dá erro — devolve nulo em toda coluna, calado. A tela de configurações
> mostrava o fuso certo, porque ela lê por outro caminho, e o resto do sistema calculava tudo em
> São Paulo. Para um cliente em Manaus, o mês inteiro sairia deslocado.
>
> Ninguém tinha visto porque o único ambiente de teste é São Paulo — onde o valor certo e o
> valor padrão são o mesmo byte.

---

## Slide 5 · Status e demonstração — 2:30 a 4:20

### Antes de dar play — 2:30 a 2:45 `(15s)`

> Onde o sistema está hoje: **onze módulos de domínio, dezenove tabelas, cento e cinquenta e
> oito testes unitários e vinte testes de isolamento** — que sobem banco de verdade e provam as
> duas camadas. Eles são bloqueantes: se nascer um repositório sem cobertura, o CI falha.
>
> Isto aqui é o sistema rodando. Não tem áudio — eu narro.

`[dê play. O vídeo tem 1:25. As marcas abaixo são o relógio DO VÍDEO.]`

### Narração sobre o vídeo — 2:45 a 4:10 `(85s)`

| Vídeo | Fale |
|---|---|
| **0:00** Início | "O Início responde a pergunta do mês: **quanto sobrou**. Ao lado, o que precisa de atenção — contas vencidas e festas que ainda não foram apuradas." |
| **0:06** Eventos | "As festas, em cartaz. Próximas e passadas, e **a cor é derivada do nome** — toda edição da mesma série nasce com a mesma identidade." |
| **0:13** Grade de custos | "Dentro de uma festa, o orçamento. Agrupado por categoria, que é como se lê um orçamento de festa: quanto foi de atração, quanto foi de equipe." |
| **0:19** Editando a célula | "Repare agora: **estou editando direto na célula, e não aparece carregamento nenhum.** A mutação é otimista — a tela muda primeiro e reverte se o servidor recusar. O sistema anterior deste cliente foi reprovado por mostrar spinner a cada clique." |
| **0:27** Contas a pagar | "Cada custo com vencimento vira conta a pagar, na ordem de quem vence primeiro." |
| **0:33** Ponto de equilíbrio | "E o ponto de equilíbrio: **quantos pagantes zeram a festa.** Esse número é função pura, e roda igual no servidor e no navegador — o total da tela não pode divergir do total do relatório." |
| **0:42** Fila da organização | "Esta tela é nova. Quem faz seis festas no mês não quer abrir seis telas para saber o que vence quinta. **Aqui está tudo, de todas as festas, por vencimento** — e cada linha diz de que festa ela é." |
| **0:49** Pagando | "Registrando um pagamento: valor, data e forma. Pode ser parcial, e o resto continua em aberto na mesma conta. **A linha sai da fila no mesmo quadro.**" |
| **0:59** Comparativo | "O comparativo: todas as edições lado a lado. **Violeta é o que foi previsto, lima é o que aconteceu** — e é por isso que o histórico vale: a próxima festa deixa de ser chute." |
| **1:08** Resumo da festa | "E o resumo em uma página, que foi o pedido mais repetido: o produtor divide o lucro com um sócio, e precisava de **algo que ele mandasse no WhatsApp** — não de uma planilha." |
| **1:16** Volta ao Início | `[deixe terminar em silêncio]` |

### Depois do vídeo — 4:10 a 4:20 `(10s)`

> As dez fases do plano estão entregues em funcionalidade, e o sistema está publicado — função e
> banco **na mesma região**, em São Paulo. O que falta é verificação e infraestrutura, não
> recurso.

---

## Slide 6 · Próximos passos — 4:20 a 4:50

> Estes quatro itens não são lista de desejo: saíram de **uma auditoria escrita do próprio
> sistema**, com cada achado verificado no código. E três deles já estão entregues.
>
> O primeiro é o mais contraintuitivo, e é o que eu levo deste trabalho. A auditoria achou a
> palavra **"pago" significando duas coisas na mesma tela**: o dinheiro que saiu do caixa, e
> quanto o custo acabou sendo. Dois centímetros uma da outra. **A correção não foi código novo —
> foi tirar ambiguidade de palavra.**
>
> O segundo e o terceiro vieram juntos: a fila que vocês acabaram de ver, e a possibilidade de
> **desligar o que a pessoa não usa.** Quem faz uma festa por mês recebia o sistema de quem faz
> trinta — seis abas e três valores por linha. Agora seis perguntas na entrada decidem isso.
>
> O que fica em aberto é a **série de eventos**: uma casa noturna faz 52 festas por ano, e hoje
> são 52 eventos independentes. A série é a entidade que falta no modelo.

`[30 segundos.]`

---

## Slide 7 · Dúvidas — 4:50 a 5:00

> É isso. Obrigado — e eu fico à disposição.

`[Se ninguém perguntar nada, feche com esta frase, que é a melhor que você tem:]`

> A parte difícil deste trabalho não foi construir as telas. Foi descobrir que elas pediam demais.

---

## Perguntas prováveis, e a resposta curta

| Se perguntarem | Responda |
|---|---|
| **"Já não existe isso pronto?"** | A lacuna do slide 2: ERP não cabe no preço, planilha não trava erro, bilheteria resolve a venda e não o custo. |
| **"Como você garante que um cliente não vê o do outro?"** | Duas camadas, e a de baixo é o banco. Mais: há vinte testes que sobem Postgres de verdade e tentam o acesso cruzado. Eles são bloqueantes no CI. |
| **"Por que não usou um ORM mais conhecido?"** | Drizzle gera SQL explícito e migration versionada e conferível. Em sistema que isola dado por política de banco, eu preciso enxergar a consulta que vai sair. |
| **"O que falta de verificação?"** | Três coisas, e eu sei nomear: teste de integração do fluxo de convite — o único fluxo sem teste —, monitoramento de erro ligado, e rotina de backup. |
| **"Quanto tempo levou?"** | Um desenvolvedor, oito semanas, dez fases planejadas antes de escrever a primeira linha. |
| **"Isso tem cliente?"** | Está publicado como demo, com dado de exemplo. O próximo passo é a migração dos dados que o primeiro cliente já tem em planilha. |

---

## Checklist de palco

- [ ] Abrir o sistema publicado **numa aba** antes de começar, para o caso de pedirem ao vivo.
- [ ] Testar o vídeo no projetor. Ele está embutido no slide 5 e **não tem áudio** — se o
      PowerPoint pedir permissão para reproduzir, resolva isso antes, não na hora.
- [ ] Trocar `linkedin.com/in/seu-perfil` pelo seu, no slide 7.
- [ ] Decidir se o e-mail do slide 7 é o pessoal ou o `@unisenac.edu.br`.
- [ ] Levar o vídeo também **solto, num pendrive** (`camarim-demo.mp4`). Se o arquivo do slide
      falhar, você abre o mp4 e narra igual.
