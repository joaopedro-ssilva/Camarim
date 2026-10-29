# Roteiro de falas — pitch de 5 minutos

Para `camarim-pitch.pptx`, **11 slides**. O vídeo do slide 9 dura cerca de **1 minuto** e é
narrado ao vivo, sem áudio próprio — você fala por cima dele.

**Como ler este arquivo.** Um bloco por slide, na ordem. O que está em citação é **para falar**.
O que está `entre colchetes` é instrução de palco. O que está em "Se perguntarem" é munição que
você só usa se precisar.

**Ritmo.** São cerca de 600 palavras de fala em 4 minutos, fora o vídeo. Isso dá **150 palavras
por minuto**, que é conversa, não leitura. Se você estiver lendo, está rápido demais.

**Os slides têm 666 palavras no total, 60 por slide em média.** Eles não são o roteiro: são a
imagem de apoio. Quem lê o slide inteiro não ouve você.

---

## Slide 1 · Capa — `0:00 → 0:15` (15s)

> Boa tarde. Eu sou o João Pedro, do curso de Análise e Desenvolvimento de Sistemas.
>
> E antes de falar do sistema, eu preciso falar de onde ele veio.

`[Só isso. Não leia o slide — ele já tem seu nome e seu curso. Olhe para a banca e vire o slide.]`

---

## Slide 2 · De onde vem o problema — `0:15 → 0:40` (25s)

> **Eu produzo eventos.**
>
> Então o problema que eu escolhi resolver não veio de pesquisa de mercado. Ele veio da minha
> própria planilha.
>
> Cachê, equipe, estrutura, bar — eu já fechei essa conta num sábado de manhã, depois da festa.
>
> E todo produtor que eu conheço trabalha assim: uma planilha por festa. E uma planilha **nova**
> a cada festa.

`[Esta é a sua credencial, e ela vale mais que qualquer número. Diga com naturalidade, sem se
desculpar por não ser "só" desenvolvedor. Quem fala do problema de dentro tem outra autoridade.]`

---

## Slide 3 · O problema — `0:40 → 1:08` (28s)

> O problema não é que falta planilha. É que **a planilha de uma festa não conversa com a
> próxima.**
>
> Cada festa começa do zero, mesmo quando a maior parte do custo se repete inteira da edição
> anterior: a mesma atração, a mesma equipe, a mesma estrutura.
>
> O dado de hoje não vira estudo para o mês que vem, porque arquivo fechado não compara nada com
> nada.
>
> E aí a conta fecha tarde: **o produtor descobre se a festa deu lucro quando já contratou a
> próxima.**

`[Pausa depois da última frase. Ela é o problema inteiro em uma linha — deixe ela respirar.]`

---

## Slide 4 · Duas queixas, dois perfis — `1:08 → 1:36` (28s)

> Conversando com outros produtores, eu ouvi sempre as mesmas duas frases. E elas são opostas.
>
> `[aponte a primeira]` *"Eu tenho tudo. Só não tenho em um lugar só."* Essa é de quem controla
> bem — mas em seis arquivos. Ele não quer mais uma aba. Quer o conjunto.
>
> `[aponte a segunda]` *"Eu não me dou bem com planilha."* Essa é de quem foge dela. Anota no
> caderno e no WhatsApp. Esse não quer montar fórmula — quer **ver** o resultado.
>
> As duas pedem a mesma coisa: um lugar só, que mostre em vez de pedir para calcular.

**Se perguntarem quantos produtores você ouviu:** responda o número de verdade, mesmo que seja
pequeno. Conversa honesta vale mais que amostra inventada, e a banca percebe a diferença.

---

## Slide 5 · O mercado — `1:36 → 2:00` (24s)

> Não é que falte software de gestão no mundo. É que os três tipos que existem não respondem a
> pergunta do produtor.
>
> **ERP não cabe:** é preço e complexidade de indústria para uma equipe de cinco pessoas.
> **Planilha não trava erro:** sem acesso por pessoa, sem validação. E **bilheteria resolve a
> venda** — não o custo da festa, que é exatamente onde o lucro se perde.
>
> E o comprador não é um só: casa com festa semanal, produtor com uma festa por mês, produtor
> com várias, festival anual. Quatro rotinas, a mesma pergunta.

> [!IMPORTANT]
> **Este slide não tem número de mercado, de propósito.** Eu não inventei tamanho de mercado nem
> número de produtoras no Brasil. Se a banca pedir, diga que o recorte ainda é qualitativo e que
> o número viria de uma fonte, não de estimativa sua. Se você quiser pôr número aqui, me traga a
> fonte (IBGE, Abrape, Sebrae) que eu monto o slide.

---

## Slide 6 · Arquitetura ponta a ponta — `2:00 → 2:28` (28s)

> `[percorra a régua com o dedo, da esquerda para a direita]`
>
> O caminho de uma requisição: navegador, Next.js, service, banco.
>
> O que importa está no meio, nas caixas três e quatro: **o identificador da organização nunca
> vem do cliente.** Vem da sessão, no servidor — e a transação carrega essa identidade para
> dentro do Postgres.
>
> Daí sai a escolha da stack: **quem guarda a trava é o banco, não o código.**
>
> E o desempenho é medido, não estimado: de doze a sessenta e quatro milissegundos por rota,
> autenticação e banco incluídos.

---

## Slide 7 · Onde está a complexidade — `2:28 → 3:00` (32s)

> `[este é o slide para gastar tempo — é o que responde "qual é a complexidade técnica do
> trabalho"]`
>
> Isolar uma produtora da outra tem duas camadas: a aplicação filtra por organização, **e** o
> Postgres recusa a linha por política. A variável que a política compara é setada por
> transação, nunca por conexão — se fosse por conexão, ela vazaria para o pedido seguinte pelo
> pool, e um cliente leria o dado do outro.
>
> `[pausa — aponte A ARMADILHA]`
>
> E aqui está o erro que me custou tempo, que é o que prova a regra.
>
> O papel padrão do provedor de banco vem com **BYPASSRLS** ligado. E papel com BYPASSRLS não é
> alcançado nem quando você força a política. Se a aplicação conectasse com ele, as duas camadas
> virariam uma só — em silêncio.
>
> Descobrir isso no deploy transformou "usar dois papéis" de zelo em **regra**.

**Se sobrar tempo, ou se perguntarem se achou outro erro:**

> Achei um pior. O fuso horário da organização nunca chegava à aplicação: a tabela de perfil
> também é protegida, e eu a lia com um `LEFT JOIN` fora do escopo. Join que não casa não dá
> erro — devolve nulo em toda coluna, calado. A tela de configurações mostrava o fuso certo,
> porque ela lê por outro caminho, e o resto do sistema calculava tudo em São Paulo. Para um
> cliente em Manaus, o mês inteiro sairia deslocado.

---

## Slide 8 · Onde está hoje — `3:00 → 3:18` (18s)

> Onze módulos de domínio, dezenove tabelas, cento e cinquenta e oito testes unitários e vinte
> testes de isolamento — que sobem banco de verdade e provam as duas camadas.
>
> As dez fases do plano estão entregues, e **o sistema está publicado e rodando.**
>
> O que falta é verificação e infraestrutura, não recurso. E eu sei nomear o que é: monitoramento
> de erro ligado, rotina de backup, e um fluxo que ainda não tem teste.

`[Rápido. O próximo slide é a demonstração, e é nele que o tempo deve ser gasto.]`

---

## Slide 9 · Demonstração — `3:18 → 4:22` (≈64s)

> Isto aqui é o sistema rodando. Não tem áudio — eu narro.

`[dê play. A narração abaixo segue o relógio DO VÍDEO.]`

| Vídeo | Fale |
|---|---|
| **0:00** Início | "A pergunta do mês: **quanto sobrou.** E ao lado, o que precisa de atenção." |
| **0:08** Eventos | "As festas em cartaz. A cor vem do nome, então toda edição da mesma série nasce igual." |
| **0:16** Grade de custos | "O orçamento, agrupado por categoria — que é como se lê orçamento de festa: quanto foi de atração, quanto foi de equipe." |
| **0:24** Editando | "Repare que eu edito direto na célula e **não aparece carregamento nenhum.** Esse é o requisito que reprovou o sistema anterior deste cliente." |
| **0:34** Contas a pagar | "Tudo que vence, de todas as festas, numa fila só — por data, não por evento." |
| **0:44** Comparativo | "Violeta é o previsto, lima é o que aconteceu. **É aqui que a próxima festa deixa de ser chute.**" |
| **0:52** Resumo | "E uma página só, para mandar ao sócio no WhatsApp." |

`[deixe terminar em silêncio]`

### Como montar este slide

A moldura tracejada está em **16:9 exato**, então o vídeo encaixa sem deformar. No Google
Slides: **Inserir → Vídeo → Google Drive**, e posicione por cima da moldura. Depois apague a
moldura e os dois textos de dentro dela.

**Leve o arquivo também num pendrive.** Vídeo que não toca no projetor custa a apresentação
inteira — com o arquivo à mão você abre e narra igual.

---

## Slide 10 · Para onde vai — `4:22 → 4:50` (28s)

> Hoje o fluxo da festa está de pé inteiro: criar, duplicar a anterior, lançar custo e receita,
> acompanhar o que vence, e ver o resultado.
>
> Mas a ideia não para no financeiro de uma festa. **A ideia é o ecossistema do produtor.**
>
> O exemplo mais claro é promoter: hoje ninguém sabe direito quem levou quanta gente, e a
> comissão se acerta de cabeça. Isso é dado, e dado cabe aqui.
>
> Depois vem a série — uma casa noturna faz cinquenta e duas festas por ano, e hoje são cinquenta
> e dois eventos soltos — e a equipe por noite.

> [!WARNING]
> **A coluna da esquerda está pronta. A da direita é direção, não promessa.** Deixe isso claro na
> fala: prometer na banca o que não existe é o jeito mais fácil de perder a pergunta seguinte.

---

## Slide 11 · Dúvidas — `4:50 → 5:00` (10s)

> É isso. Obrigado — e eu fico à disposição.

`[Se ninguém perguntar nada, feche com a melhor frase que você tem:]`

> A parte difícil deste trabalho não foi construir as telas. Foi descobrir que elas pediam
> demais.

---

# Perguntas prováveis, e a resposta curta

| Se perguntarem | Responda |
|---|---|
| **"Já não existe isso pronto?"** | O slide 5: ERP não cabe no preço, planilha não trava erro, bilheteria resolve a venda e não o custo. |
| **"Quantos produtores você entrevistou?"** | O número de verdade. E complete: "mas o primeiro usuário sou eu, e é por isso que eu sei onde dói." |
| **"Qual o tamanho do mercado?"** | "Ainda é recorte qualitativo. Eu preferi não estimar número que não tenho fonte para sustentar." |
| **"Como você garante que um cliente não vê o do outro?"** | Duas camadas, e a de baixo é o banco. Mais: vinte testes sobem Postgres de verdade e tentam o acesso cruzado. São bloqueantes no CI. |
| **"Por que não usou um ORM mais conhecido?"** | Drizzle gera SQL explícito e migration versionada. Em sistema que isola dado por política de banco, eu preciso enxergar a consulta que vai sair. |
| **"O que falta de verificação?"** | Três coisas, e eu sei nomear: teste de integração do fluxo de convite, monitoramento de erro ligado, e rotina de backup. |
| **"Quanto tempo levou?"** | Um desenvolvedor, oito semanas, dez fases planejadas antes da primeira linha de código. |
| **"Isso tem cliente?"** | Está publicado como demo, com dado de exemplo. O próximo passo é migrar os dados que o primeiro produtor já tem em planilha. |

---

# Checklist antes de apresentar

- [ ] **Inserir o vídeo** no slide 9, no Google Slides, por cima da moldura tracejada.
- [ ] Apagar a moldura e os dois textos de dentro dela depois de pôr o vídeo.
- [ ] Trocar `linkedin.com/in/seu-perfil` pelo seu, no slide 11.
- [ ] Decidir se o e-mail do slide 11 é o pessoal ou o `@unisenac.edu.br`.
- [ ] Abrir o sistema publicado **numa aba**, antes de começar, para o caso de pedirem ao vivo.
- [ ] Levar o vídeo solto num pendrive.
- [ ] Cronometrar uma vez inteira. Se passar de 5:00, o corte é o parágrafo do ERP no slide 5.
