# Desafios técnicos e operacionais

Registro honesto do que este projeto tem de difícil. Metade já foi enfrentado e resolvido —
com o custo anotado, para ninguém desfazer sem saber o preço. A outra metade está pela frente
e merece ser lida antes de virar surpresa na semana 6.

---

## Parte 1 — Já enfrentados

### 1.1 RLS não vale para superusuário, e o Postgres do Docker é superusuário

**O que aconteceu.** As policies de RLS foram criadas, `ENABLE` e `FORCE ROW LEVEL SECURITY`
aplicados nas dez tabelas de dados. O teste seguinte mostrou a organização B lendo linha da A,
inserindo com `organizacao_id` forjado e vendo tudo sem contexto nenhum. As policies existiam
e não faziam nada.

**Por quê.** `POSTGRES_USER` do container `postgres:16` é superusuário, e superusuário ignora
RLS incondicionalmente — `FORCE` só resolve o caso do **dono** da tabela, não o do superusuário.
No Neon o problema é parecido mas mais sutil: o papel padrão não é superusuário, mas **é dono
das tabelas**, então sem `FORCE` as policies também seriam ignoradas.

**Como está resolvido.** Duas URLs de banco:

- `DATABASE_URL_ADMIN` — dono das tabelas, faz DDL, usada só por `db:migrate` e `drizzle-kit`.
- `DATABASE_URL` — papel de aplicação criado por `scripts/migrar.ts` com
  `NOSUPERUSER NOBYPASSRLS`, sem posse de tabela, com `GRANT` de CRUD e
  `ALTER DEFAULT PRIVILEGES` para as tabelas futuras.

Quando as duas apontam para o mesmo usuário (o caso do Neon), a criação de papel é pulada e o
`FORCE ROW LEVEL SECURITY` cobre o cenário.

**O risco que fica.** Alguém colar a URL de admin na Vercel como `DATABASE_URL` e desligar o
isolamento sem nenhum sinal visível. Não há como o código detectar isso sozinho.
**Recomendação operacional:** no Neon, crie o papel de aplicação e guarde a URL de admin fora
do painel da Vercel.

### 1.2 Better Auth gera id opaco; a especificação pede `uuid`

**O conflito.** A seção 6 manda `organizacao_id uuid FK` referenciando `organization.id`, mas
também manda não modificar o schema gerado pelo Better Auth — que por padrão emite id de texto
opaco.

**Resolução.** `better-auth@1.7.4` aceita `advanced.database.generateId: 'uuid'`. É
configuração, não alteração de schema: as tabelas mantêm exatamente os mesmos campos, os ids
passam a ser UUID de verdade e a FK `uuid` funciona. Verificado em execução: o usuário do seed
nasceu com `id` UUID e o login funciona.

**Cuidado.** A versão está fixada sem `^` no `package.json`, de propósito. Mudar a linha do
Better Auth exige revalidar isto — e o schema é validado pela própria biblioteca na inicialização
(foi ela que acusou a falta de `invitation.created_at`, corrigida na migration `0001`).

### 1.3 `Σ round(x)` não é `round(Σ x)` — e o relatório discorda de si mesmo

**O problema.** Custo percentual incide sobre a receita bruta. A primeira versão agregava no
SQL (somava os percentuais e aplicava uma vez) para a lista de eventos, e calculava linha a
linha na tela do evento. As duas respostas diferem em alguns centavos, porque arredondamento
não é distributivo.

Centavos de diferença entre a lista e o detalhe são suficientes para o usuário parar de confiar
no produto inteiro. Num sistema financeiro isso não é detalhe de precisão, é perda do cliente.

**Resolução.** Nenhum cálculo acontece em SQL. O repository devolve as **linhas cruas** e
`modules/relatorios/domain/calculos.ts` é a única fórmula do sistema, rodando igual no servidor
e no navegador.

**O custo.** A listagem carrega as linhas de custo e receita dos eventos filtrados. Para o
público-alvo (a partir de dez eventos por ano, até um por semana) isso é da ordem de milhares
de linhas, não milhões, e a listagem quase sempre vem filtrada por período. **Se um cliente
passar de ~5.000 eventos**, esta decisão precisa ser revista — provavelmente com uma tabela de
resumo por evento, mantida por trigger, e não com fórmula duplicada em SQL.

### 1.4 Realizado de custo percentual: número calculado, não digitado

A seção 7 diz que o custo percentual incide sobre a receita bruta, "prevista no cálculo do
orçado, realizada no cálculo do realizado". Consequência direta: a coluna
`valor_realizado_centavos` de uma linha percentual **não entra na conta** — o realizado dela é
o que a receita realizada produziu.

A grade reflete isso: para linha percentual, a célula de realizado é somente leitura e mostra o
valor calculado. Campo editável que o cálculo ignora seria uma promessa falsa.

**Ponto para o dono do produto decidir:** se na vida real acontecer de o DJ receber um valor
combinado diferente do percentual exato, hoje o jeito é trocar a linha para `fixo` e digitar. É
uma decisão de produto, não uma limitação técnica.

### 1.5 `Date` vira string ao atravessar a rede

O dado inicial desce do Server Component com `Date` de verdade (a serialização do React trata
isso). O mesmo dado, buscado depois pela API para revalidação, chega como string ISO. Sem
tratamento, a tela mostra a data certa no primeiro carregamento e quebra na primeira
revalidação — bug que só aparece depois de 60 segundos de tela aberta.

Resolvido explicitamente: `lib/wire.ts` define `Serializado<T>` e cada módulo com data expõe
uma função de reidratação (`modules/eventos/wire.ts`). O `queryFn` reidrata antes de guardar no
cache, para o componente nunca ver os dois formatos.

### 1.6 Transação do node-postgres não aceita comando paralelo

`Promise.all` dentro de `comOrg()` intercala comandos na mesma conexão e corrompe a transação.
Já corrigido em `evento.service.duplicar` (as duas cópias rodam em sequência). `Promise.all`
entre **services** continua correto — cada um pega a própria conexão do pool. A página do
evento faz exatamente isso para carregar as cinco fontes de dado de uma vez.

### 1.7 Pool de conexão e hot reload

Cada salvamento em desenvolvimento recria o módulo e abriria um pool novo, até o Postgres
recusar conexão. O pool fica em `globalThis` fora de produção (`src/db/index.ts`).

Em produção, o `max` do pool é baixo de propósito: em serverless cada instância tem o seu, e o
limite real é o do pooler do Neon. **Conexão ao Neon sempre pelo pooler**, e
`export const runtime = 'nodejs'` em toda rota que toca o banco — o driver `pg` não roda no Edge.

### 1.8 Rate limit em memória é teatro em serverless

O Better Auth traz rate limit desligado, e ligado em memória por padrão. Na Vercel, cada
instância tem a própria memória: cinco instâncias significam cinco vezes o limite. Está
configurado com `storage: 'database'` e tabela `rate_limit`, com regras mais duras em
`/sign-in/email`, `/sign-up/email` e `/forget-password`.

### 1.9 ESLint de fronteiras: a versão da configuração mudou

`eslint-plugin-boundaries@7` renomeou `element-types` para `dependencies`, `rules` para
`policies` e trocou a sintaxe dos seletores. Pior: uma configuração aparentemente válida pode
**não classificar** um tipo de arquivo e deixá-lo fora de todas as regras, em silêncio — foi o
que aconteceu com `schema.ts` e `types.ts` na primeira tentativa (elementos casam **pasta**, não
arquivo).

As regras foram testadas nos dois sentidos: violação deliberada precisa falhar, import legítimo
precisa passar. **Repita esse teste sempre que mexer no `eslint.config.mjs`.** Regra de
fronteira que ninguém testa é comentário caro.

### 1.10 Onde a regra 2 foi refinada, e por quê

A regra diz: um módulo nunca importa o repository de outro; chama o service do outro.

Duas contagens não cabem nisso sem criar ciclo:
- `categorias/repository` conta uso em `custo_evento` e `receita_evento` (a categoria pode ser
  excluída ou só desativada?);
- `pessoas/repository` conta uso em `custo_evento` (a pessoa pode ser apagada ou tem que ser
  anonimizada?).

Fazer via service criaria ciclo de import: `custos.service` valida categoria chamando
`categorias.service`, que por sua vez precisaria de `custos.service` para a contagem.

**Decisão:** o repository pode **ler** tabela de outro domínio para contagem e validação de
integridade referencial; **escrever, nunca**. A regra como está escrita continua valendo
(nenhum repository de outro módulo é importado) e o lint continua verde. Está documentado no
cabeçalho dos dois arquivos.

Se você preferir a leitura estrita da regra, a alternativa é uma view ou uma função de banco —
mas isso move a lógica para o SQL, contrariando a decisão 1.3. **Vale uma confirmação do dono
do projeto.**

---

### 1.11 Três bugs que a revisão por captura de tela não pegava

Ao abrir o console do navegador pela primeira vez — em vez de só olhar a captura — apareceram
três defeitos que estavam em **todas as telas, inclusive as que eu tinha dado por prontas**.

**a) Laço infinito de renderização no provedor de atalhos.** `ProvedorDeAtalhos` expunha
`{ registrar, registrados }` num contexto só. Cada `useAtalho` registra num efeito que depende
do contexto; quando um atalho entrava, `registrados` mudava, o valor do contexto mudava, e
**todos** os efeitos de registro re-rodavam — removendo e registrando de novo, o que mudava a
lista outra vez. "Maximum update depth exceeded" em laço, queimando CPU em segundo plano em
toda página. Corrigido separando em dois contextos: a função de registrar, que é estável para
sempre, e a lista, consumida só pelo painel de `?`.

**b) O script inline de tema saía com JavaScript inválido.** `app/layout.tsx` é Server
Component e importava `CHAVE_TEMA` de um módulo marcado `'use client'`. O Next entrega ao
servidor um *stub* que lança ao ser convertido em texto, e a constante era interpolada numa
template string — resultado: `Uncaught SyntaxError: missing ) after argument list` antes da
primeira pintura, e o tema salvo pelo usuário simplesmente ignorado. Constante compartilhada
entre servidor e cliente agora mora em `lib/tema.ts`. **Regra:** módulo de cliente exporta
componente e hook, nunca valor que o servidor precisa ler.

**c) `comoFilho` do `Botao` nunca funcionou.** O Radix `Slot` recebia três filhos — o girador,
o conteúdo e a legenda da tecla — mesmo com dois deles `null`, e quebrava com "Expected a
single React element child". Não apareceu antes porque todo uso de `comoFilho` estava em
caminho condicional que eu nunca tinha renderizado (tela vazia, item de apuração pendente).
Corrigido com `Slottable`, que marca qual filho o Slot deve assumir.

**A lição é sobre método, não sobre React.** Revisar por captura de tela prova que o layout
desenhou; não prova que a página não está em laço nem que um script falhou. O roteiro de
revisão visual passou a incluir a leitura do console (`Runtime.consoleAPICalled`,
`Log.entryAdded` e `Runtime.exceptionThrown` via CDP) em cada tela, e não só a foto.

---

### 1.12 Sessão sem organização ativa: o convite que não saía

O convite de membro respondia `ORGANIZATION_NOT_FOUND` mesmo com o usuário sendo dono da
organização. A causa: a aplicação descobre o tenant em `lib/tenant.ts`, lendo a tabela `member`
a cada request — e nunca gravava `session.activeOrganizationId`, que é de onde os endpoints do
plugin de organização leem.

Havia duas saídas. A fácil era o cliente mandar o `organizationId` na chamada; funciona, porque
o plugin confere a permissão de quem chama. Mas coloca o id do tenant na mão do navegador, que é
exatamente o que a **regra inviolável nº 4** existe para evitar — e uma exceção dessas vira
precedente. A escolhida foi carimbar a organização na sessão, no servidor, por
`databaseHooks.session.create.before`.

Efeito colateral honesto: **quem pertence a duas organizações entra sempre na primeira.** Trocar
de organização não tem tela, e o carimbo é feito no login. Está na lista de dívidas.

### 1.13 Ler o convite pelo cliente dizia a coisa errada

A primeira versão da tela de aceite lia o convite por `authClient.organization.getInvitation`.
Esse endpoint recusa quando a sessão é de **outro e-mail** — e a tela, que só sabia distinguir
"deu certo" de "deu erro", mostrava *"este convite expirou ou não existe"* para quem estava
apenas logado na conta errada. O usuário concluiria que o link queimou e pediria outro, que
falharia igual.

A leitura passou para o servidor (`organizacao.conviteAberto`), que tem o banco e não depende de
quem está logado. Agora a tela distingue quatro estados — não existe, venceu, já foi usado, é
para outro e-mail — e o último mostra os dois endereços e um botão de trocar de conta.

**Foi encontrado por captura de tela, não por teste.** Um teste de integração do fluxo de
convite continua não existindo.

### 1.14 A grade era navegável por teclado e muda para leitor de tela

A auditoria de acessibilidade encontrou **setenta campos sem rótulo** na tela do evento: cada
célula das grades de custo e receita é um `<input>` solto, e o cabeçalho da coluna não chega ao
leitor de tela quando o foco entra nele. Quem navega por teclado ouvia "caixa de edição" dezenas
de vezes seguidas sem saber em que coluna estava.

A seção 9 pede "navegação por teclado completa nas grades". As teclas sempre funcionaram — Tab,
Enter, Esc. O que faltava era saber onde se está. Cada célula agora recebe `aria-label` no
formato "Orçado de cachê headliner": coluna mais identificação da linha, com a posição como
reserva enquanto a descrição está vazia.

A lição repete a de 1.11: **o que não é medido não é verificado.** O roteiro de revisão agora
inclui uma auditoria por CDP que confere nome acessível de todo controle, rótulo de todo campo,
`alt` de toda imagem e a existência de um `h1` e um `main` por página.

---

### 1.15 A grade em cards: menos código do que a estimativa temia

A grade em duas interfaces era "a maior subestimativa do projeto" (2.1) — dois a três dias
orçados. Saiu em uma fração disso, e o motivo é uma decisão de arquitetura que já estava tomada:
**as células (`Celula*`) e o hook de mutação eram independentes do layout de tabela.**

O cartão do celular não reimplementa edição, validação, atualização otimista nem foco. Ele
renderiza exatamente as mesmas `CelulaSelecao`, `CelulaTexto`, `CelulaValor`, `CelulaData` num
arranjo empilhado — rótulo à esquerda, campo à direita — e chama o mesmo `editar.mutate`. Editar
no cartão salva pelo mesmo caminho que editar na tabela, porque é literalmente o mesmo caminho.

O que a estimativa de "duas a três diárias" não previu é que o trabalho difícil (célula editável
com Tab/Enter/Esc, otimismo, reversão) já tinha sido pago uma vez e servia aos dois layouts. A
lição para o futuro: **o custo de uma segunda interface é proporcional a quanto a primeira
misturou dado com apresentação.** Aqui não misturou, então a segunda foi barata.

O que ficou de fora do cartão, de propósito: o arrastar para reordenar (trocado por setas ↑↓,
que funcionam em toque) e a densidade da tabela (um cartão é mais alto que uma linha — é o preço
de caber em 390px, e é o certo).

### 1.16 Sentry prometido em comentário, nunca chamado

O comentário de `lib/api.ts` dizia que erro desconhecido "vai para o Sentry". **Não ia.** Não
havia nenhum `captureException` no código, e mesmo que os arquivos de instrumentação
existissem, o `onRequestError` do Next nunca veria esses erros: o `try/catch` do `responder()`
os captura antes de bubblar para o framework. O comentário descrevia uma intenção, não o que o
código fazia.

A correção tem duas partes. Os arquivos de instrumentação (`instrumentation.ts`,
`instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`) foram criados,
todos gated por DSN — sem `SENTRY_DSN` nada inicializa, o build local e o CI seguem sem depender
de conta. E a captura no ramo 500 do `responder()` virou explícita (`registrarNoSentry`), porque
é o único jeito de um erro já capturado chegar ao Sentry.

**Ligar é uma variável de ambiente, não um deploy de código.** Está entre as pendências de
operação, não de desenvolvimento.

---

### 1.17 O delay ao trocar de aba, e a regressão que os cards trouxeram

O dono do produto relatou lentidão intermitente ao trocar de aba na tela do evento. Medindo com
CDP em vez de adivinhar, a troca em si era rápida (3–18 ms), mas o **peso da árvore** não: a tela
tinha **56 comboboxes Radix, 104 inputs e 1643 nós de DOM montados ao mesmo tempo**.

Duas causas somadas, uma delas minha:

1. **`forceMount` em todas as abas.** O componente `Abas` montava os cinco painéis de uma vez.
   Custos, receitas, contas a pagar, o calendário do cronograma e o simulador — tudo vivo,
   mesmo com quatro deles escondidos. Cada revalidação de 60 s reconciliava a árvore inteira.

2. **Os cards do celular dobraram os selects (regressão da rodada anterior).** A grade de custos
   passou a renderizar tabela E cartões, cada um com seus selects, e escondia um por CSS. O
   escondido continuava montado: 48 selects onde bastavam 24.

Corrigi as duas na raiz:

- **`Abas` virou montagem preguiçosa com memória**: um painel só monta na primeira vez que é
  aberto, e fica montado depois. Voltar a uma aba visitada preserva rolagem e edição pela metade,
  como antes; o que some é o custo de montar o que ninguém abriu. Não fere a seção 9 — a primeira
  visita renderiza dados já carregados, sem busca, então sem spinner.
- **As grades passaram a renderizar SÓ um layout** (tabela OU cards), via `useEhCompacto()`, em
  vez de manter os dois montados e esconder um por CSS. SSR-seguro: devolve desktop no primeiro
  render e corrige no celular após montar, um reflow só.

Resultado medido: **1643 → 574 nós (−65%), 56 → 24 selects (−57%), 104 → 31 inputs (−70%)**. A
troca de aba continua rápida, mas agora um refetch de custos reconcilia só a árvore de custos, e
não as cinco abas.

Duas lições. A primeira, de novo: **medir antes de mexer** — a troca "lenta" não era a troca, era
a árvore. A segunda é sobre o custo escondido de esconder por CSS: `display:none` não paga
layout, mas paga reconciliação de React e mantém componentes vivos. Quando o subtree escondido é
pesado (dezenas de Radix), renderizar condicionalmente ganha de esconder.

---

### 1.18 Pré-aquecimento escalonado parecia elegante e adiava o próprio clique

A primeira correção do delay entre abas (1.17) trocou "monta tudo de uma vez" por "monta uma
aba por vez, em `requestIdleCallback`, e se o clique chegar antes disso terminar, monta a aba
clicada como `useTransition`". Parecia a solução certa: nunca disputa quadro com o usuário,
nunca bloqueia scroll.

**O dono do produto continuou sentindo delay no clique.** A causa: `useTransition` marca a
atualização como de baixa prioridade, e o React tem liberdade de **adiar a aparição do
resultado** até um momento mais conveniente — que é exatamente o comportamento desejado quando
a transição compete com outra coisa importante na tela, e é exatamente o comportamento ERRADO
quando a transição *é* a coisa que o usuário está esperando ver. Clicar numa aba e o conteúdo
demorar a aparecer, mesmo que o clique em si tenha "respondido", ainda é sentido como lentidão.

A correção: **montar todas as abas de uma vez, num único efeito, sem escalonar e sem
transição**, logo após o primeiro paint. Sem `requestIdleCallback` — o alvo não é "quando o
navegador tiver folga", é "antes que o usuário consiga clicar". Medido: 1000ms depois de
navegar, as 5 abas já estavam montadas; um clique de teste no pior caso possível (150ms após
navegar, quase certamente antes do efeito rodar) caiu no fallback síncrono e resolveu em 22ms.

Isto só foi seguro montar de uma vez porque 1.17 já tinha cortado a árvore da tela do evento
para ~570 nós — a "montagem em lote" de agora é a MESMA ideia do `forceMount` original que
1.17 tinha abandonado por pesado, só que sobre uma árvore 65% mais leve. As duas correções são
a mesma técnica aplicada em momentos diferentes do mesmo problema: o \`forceMount\` nunca foi
errado em si, era caro demais para a árvore de antes.

**Lição:** `useTransition` resolve "não travar a interface enquanto algo pesado atualiza em
segundo plano". Não resolve "o usuário está olhando para o botão esperando o resultado
aparecer" — para isso o trabalho precisa estar pronto ANTES do clique, não ficar mais suave
depois dele.

---

### 1.19 Os "segundos" eram o modo dev — e o Turbopack não era a resposta

O dono do produto relatou delay de alguns segundos para abrir telas e trocar de aba, e pediu
diagnóstico a fundo. As medições anteriores (1.17, 1.18) tinham olhado só a troca de aba
interna, em milissegundos — por isso não explicavam segundos. Estávamos medindo coisas
diferentes.

TTFB de cada rota com curl, frio e quente, em três configurações:

| | dev webpack | dev Turbopack | produção |
|---|---|---|---|
| frio | 1,0–2,5 s | 0,8–2,3 s | **12–64 ms** |
| quente | 150–300 ms | 235–435 ms | **12–32 ms** |

Três conclusões:

1. **A aplicação é rápida.** 15–30 ms por rota em produção, com autenticação e banco. Não
   havia nada para otimizar no código — e otimizar teria sido trabalho jogado fora sobre um
   problema que não existe para o usuário.
2. **Os segundos são o `next dev`**: compilação sob demanda na primeira visita a cada rota,
   recompilação em cascata quando outra rota compila (compilar `/api/eventos` fez `/eventos`,
   já quente, voltar a 0,87 s), e React de desenvolvimento. Nenhum disso chega ao usuário.
3. **Turbopack não resolveu — e eu quase recomendei sem medir.** A hipótese era plausível: é o
   bundler recomendado, compila incremental. A medição mostrou frio igual e quente pior neste
   projeto. Teria sido uma troca de configuração vendida como correção, sem efeito sentido.

Um detalhe de medição que quase invalidou tudo: o login contra a porta 3001 devolveu 403
(Better Auth só confia na origem 3000), e a primeira leva de "8–46 ms em produção" era o
redirect para `/entrar`, não a página. O `200` explícito na saída do curl é o que separa
uma medição de um número bonito.

A regra que fica, agora no CLAUDE.md: **julgue fluidez em `npm run start`, nunca em
`npm run dev`.** E a lição de método se repete pela quarta vez neste arquivo — a hipótese
plausível é medida antes de virar recomendação.

---

### 1.20 Subir a escala para 110% não quebrou nada — revelou o que já estava quebrado

O pedido era simples: a interface 10% maior, como abrir o sistema a 110% de zoom. A execução
foi uma linha — `html { font-size: 110% }` — porque toda a escala do projeto é rem: os
`--text-*`, o `--spacing` do Tailwind e as alturas de linha se movem juntos e as proporções
ficam intactas.

O que custou tempo foi o efeito colateral, e ele é a parte interessante: **nenhuma tela quebrou
por causa da escala; três tinham defeito latente que só aparecia com menos folga horizontal.**

1. **Comparativo.** Nove colunas dentro de um `overflow-hidden` (que existe por causa do raio
   do painel) e nenhum `overflow-x`. A nona coluna era CORTADA, não rolada — sumia sem deixar
   pista de que existia. Já era assim em qualquer janela estreita; 110% só trouxe o defeito
   para 1440px, onde deu para ver.

2. **`w-full` numa célula de grade editável faz o oposto do que promete.** Tentei dar a sobra
   para a descrição com `w-full`, que é a convenção da seção 8. Em tabela de LEITURA funciona;
   aqui destruiu o layout. `w-full` é `width: 100%`, e em layout automático essa coluna exige
   toda a largura disponível enquanto as outras colapsam para o próprio min-content — e como
   as células contêm campos que já são `w-full`, o min-content delas é quase zero. Resultado:
   Pessoa e Tipo viraram "Bia Marq|" e "Valo|" **mesmo com `w-40` e `w-28` declarados**. A
   correção foi largura explícita em todas as colunas e um `min-width` igual à soma delas.

3. **`min-w-[60rem]` na grade de custos virou mentira.** O valor não cobria mais a soma das
   colunas, então a tabela se espremia dentro da caixa em vez de rolar. Um mínimo que não é o
   mínimo real não protege nada. Agora ele é condicional ao modo (agrupado 71rem, lista 76rem,
   porque a coluna de categoria muda de largura).

Duas lições de método, ambas já escritas neste arquivo e ambas reaprendidas aqui:

- **Captura de tela não distingue "cortado" de "rolável".** As duas desenham igual. O que
  respondeu foi medir `scrollWidth` contra `clientWidth` do ancestral que rola, na página de
  verdade (`scratchpad/medir-rolagem.mjs`).
- **Eu li a miniatura em vez de ampliar.** O primeiro sinal da marca parecia aceitável em
  1440px; ampliado 10× era um sino de notificação. O segundo era uma cápsula de remédio. Um
  ícone de 24px se julga em zoom, não no meio de uma tela cheia.

Um detalhe que vale registrar porque poderia ter dado errado em silêncio: **os breakpoints não
se moveram.** `rem` em media query resolve contra o tamanho inicial da fonte (16px) e ignora o
override da raiz — regra do CSS, não sorte. Se resolvesse contra 17,6px, `md` iria para 844px
enquanto o `useEhCompacto()` continuaria comparando 767px em JS, e haveria uma faixa de
viewport com o CSS dizendo celular e o JS dizendo desktop.

---

### 1.21 Rodar `build` com o `dev` vivo corrompe o cache e o sintoma mente

O dono do produto relatou que o `npm run build` não passava. Aqui passava — 48 rotas, limpo.
A diferença era o `npm run dev` rodando ao mesmo tempo: os dois escrevem na mesma `.next`.

Provei sem querer. Rodei o build com o dev vivo e, minutos depois, a tela do evento passou a
responder `Cannot find module './vendor-chunks/@better-auth.js'`. O sintoma aponta para
autenticação, para dependência faltando, para qualquer coisa menos o que era: o dev
sobrevivendo com pedaços do próprio cache sobrescritos pelo build. Parar o dev, apagar `.next`
e subir de novo resolve. Nenhuma mudança de código evita — é disputa de arquivo, e no Windows
ela também aparece como `EPERM` em `.next\trace`.

Anotado na seção 2 do CLAUDE.md porque o custo de diagnosticar isso do zero é alto e a causa
não está em lugar nenhum do código.

---

### 1.22 Prettier não é o formatador deste projeto, e rodá-lo reformata meio repositório

Rodei `npx prettier --write` num arquivo para arrumar a indentação depois de uma edição. Ele
reformatou o arquivo inteiro para aspas duplas e ponto e vírgula — o oposto da convenção daqui.

Não há `.prettierrc` no repositório e não há script de formatação no `package.json`: sem
config, o prettier usa os próprios padrões. Restaurar foi possível porque a convenção é
descobrível (`--single-quote --no-semi --print-width 100`), e ela confere com os arquivos
intocados.

Cheguei a criar o `.prettierrc` para fechar a armadilha, e desfiz: **`--check` acusa 61
arquivos divergentes.** O estilo é mantido à mão e só a maioria coincide com o prettier.
Declarar a config faria parecer que o repositório é formatado por ele e convidaria um
`--write` geral — um diff enorme, zero ganho funcional, e ruído permanente em toda revisão.

Fica a regra: **não rode prettier neste repositório.** Acompanhe o estilo do arquivo em volta,
que é o que o CLAUDE.md já pede para comentário, nome e idioma.

---

### 1.23 Eu corrompi dados por nada, e chamei o sintoma de "encoding do terminal"

Testando a edição de evento, mandei um PATCH por curl com o corpo no argumento
`-d`, contendo `·` e `edição`. O Bash do Windows mutilou o UTF-8, o servidor
recebeu bytes inválidos, decodificou como U+FFFD e **gravou**. A resposta da API
já vinha com `Sexta Baile � edi��o 15` e eu descartei como problema de
codificação do console.

Não era. O banco provou:

```
edição 14 (intocada)   5365...c2b7...c3a7c3a3...   correto
edição 15 (meu PATCH)  5365...efbfbd...efbfbd...   U+FFFD
```

`efbfbd` é o caractere de substituição, e ele é **irreversível**: a informação do
byte original foi jogada fora na decodificação, então não existe conserto
automático — só reescrever o texto certo. O dono do produto viu o nome quebrado
na tela antes de eu perceber.

Três regras que ficam:

1. **Não mande texto não-ASCII por argumento de linha de comando neste
   ambiente.** Payload com acento vai em arquivo, com `--data-binary @arquivo`;
   SQL vai com `psql -f arquivo`. Foi assim que o conserto rodou.
2. **Mojibake numa resposta de API não é problema de terminal até que se prove
   que é.** O teste é byte, não impressão: `encode(convert_to(coluna, 'UTF8'),
   'hex')`. É a terceira vez neste arquivo que eu culpo a camada de exibição por
   um defeito real — antes foi captura de tela contra laço de render (1.11) e
   contra conteúdo cortado (1.20).
3. **Mensagem de commit não passa por aspas duplas.** `printf "..."` fez o Bash
   executar o que estava entre acentos graves, e duas palavras desapareceram da
   mensagem já commitada. Agora vai por heredoc com delimitador entre aspas
   simples, ou por `-F arquivo`.

---

### 1.24 O `db:reset` estava quebrado de duas formas independentes, e ninguém sabia

Ao trocar a seed, precisei resetar o banco pela primeira vez em muito tempo.
Falhou duas vezes, por motivos sem relação entre si.

**Primeiro: papel errado.** O script importava o `pool` de `src/db/index`, que
conecta com `DATABASE_URL` — o papel de APLICAÇÃO, que por desenho não é dono
das tabelas nem do schema (seção 5). Erro: `must be owner of schema public`. O
`db:migrate` já fazia certo, com `DATABASE_URL_ADMIN`; o reset nunca foi
corrigido junto. Ficou latente desde a separação dos dois papéis, porque só
aparece quando alguém de fato reseta.

**Segundo, e mais traiçoeiro: o diário de migrations não fica em `public`.** O
Drizzle guarda o controle no schema `drizzle`, então `drop schema public cascade`
o deixava intacto. O `db:migrate` seguinte lia o diário, concluía que todas as
migrations já estavam aplicadas, **pulava a criação das tabelas** e só quebrava
adiante em `constraints.sql` com `relation "public.pessoa" does not exist`.

Esse segundo é o tipo de erro que custa uma tarde: a mensagem acusa
`constraints.sql`, que está correto, enquanto a causa está três passos antes e
num schema que ninguém pensou em olhar. Reset que não limpa o diário é pior que
reset nenhum — deixa o banco num estado que nenhum comando reproduz.

---

### 1.25 `table-layout: fixed` resolveu a densidade e transferiu o erro para mim

O dono do produto disse que as grades ficaram "menos ótimas que usar um Excel",
com as informações longe umas das outras na horizontal. O diagnóstico era
estrutural: tabela `w-full` com layout automático faz o navegador distribuir a
sobra entre TODAS as colunas, então numa tela larga o valor fica longe do tipo e
o olho atravessa vão vazio entre dois dados da mesma linha.

`table-layout: fixed` inverte: cada coluna fica com a largura declarada e a sobra
vai para a única coluna sem largura — a de ações, no fim, onde espaço vazio não
custa nada.

**O preço é que largura declarada passa a ser lei: conteúdo maior é cortado, não
alarga a coluna.** E aí eu errei as larguras no olho duas vezes seguidas
(`30/08/202`, `Estrutura Norte Locaçõ`, `% da receit`) antes de admitir que
palpite não serve e escrever `scratchpad/medir-colunas.mjs`, que mede com canvas
o texto real de cada célula e responde **quantos pixels faltam**.

A medição tinha duas armadilhas próprias, as duas descobertas por número absurdo:

- **`<select>` tem `textContent` com todas as opções concatenadas.** A primeira
  versão informou que a coluna Pessoa precisava de 1160px — era a soma de doze
  nomes. Vale só a opção selecionada, mais a seta.
- **Campo de data mente no `value`.** Ele guarda ISO mas o navegador PINTA no
  formato local e ainda reserva o ícone do calendário. Medir o valor subestima e
  a coluna corta.

Com número em vez de palpite apareceu o desperdício real: **Descrição tinha 115px
sobrando** e Pessoa faltavam 38. Nenhuma das duas coisas era visível a olho.

---

### 1.26 A seed antiga escondia bug, e não por acaso

A seed tinha quatro linhas: a mesma festa em quatro edições. Mesmo nome, mesmo
local, mesma capacidade, mesmo orçamento, todas com resultado positivo. Trocada
por cinco séries e 14 eventos, **três defeitos apareceram no mesmo dia** — e
nenhum deles era novo:

1. **"A pagar" somava evento cancelado.** O total do cabeçalho de Eventos reduzia
   a lista visível inteira, sem aplicar `entraNasAgregacoes`. Com um cancelado de
   porte grande, a tela anunciava dívida que não existe. Só aparecia com um
   evento cancelado no banco, que a seed antiga não tinha.
2. **Os dois bugs do `db:reset`** (1.24), que só se manifestam para quem reseta —
   e ninguém reseta enquanto a seed serve.

A lição não é "faça seed maior". É que **seed sem caso de borda é seed que
esconde bug**, e caso de borda aqui tem nome: margem negativa, evento cancelado,
os quatro status, nome curto ao lado de nome longo, e realizado que difere do
previsto. Seed onde realizado igual a previsto faz a tela parecer certa e esconde
justamente o que o produto mede.

Detalhe que vale manter: nada de `Math.random` na seed. Toda variação sai de um
`jitter()` determinístico, pelo mesmo motivo que a cor de identidade usa hash e
não sorteio — com aleatório o dashboard muda a cada execução, nenhuma captura de
tela serve de referência e um erro de cálculo não se reproduz duas vezes.

---

### 1.27 O favicon funcionava; o que não funcionava era o cache

O dono do produto não via o ícone na aba. O `<link rel="icon">` estava no HTML, o
arquivo respondia 200 com o tipo certo, e renderizado no Chrome o desenho estava
correto. Ou seja: nada para corrigir no build.

Era cache de favicon, que é por origem, sobrevive a recarga normal e em
`localhost` guarda o globo cinza de antes de existir ícone. A resposta útil não é
"limpe o cache" — é reduzir a chance de o navegador ignorar o arquivo: um
`app/icon.png` de 32px, que é o que o navegador de fato pinta na aba.

Duas descobertas no caminho:

- **Quando `icon.png` e `icon.svg` coexistem, o Next emite só o PNG.** O SVG
  virava arquivo morto dentro de `app/`, o que é convite a achar que está ativo.
  Foi para `docs/marca/favicon-fonte.svg`, com `docs/marca/favicon.md` explicando.
- **Ícone de 16px não é o mesmo desenho do sinal da marca.** O sinal de
  `layout/marca.tsx` tem traço fino e seis lâmpadas; nesse tamanho vira borrão
  cinza. O favicon é sólido e vazado, com quatro lâmpadas grandes.

---

### 1.28 A pergunta "por que eu tenho que marcar isso?" era sobre o LUGAR, não sobre a marca

O dono do produto perguntou o que era o checkbox "Bilheteria" na grade de
receitas, disse que achou ruim ter que marcar, e pediu para tirar se não houvesse
motivo sólido.

Havia. `eh_bilheteria` decide duas contas:

- **Ticket médio** = bilheteria ÷ pagantes. Dividir bar e patrocínio por
  pagantes não significa nada.
- **Ponto de equilíbrio**, que separa receita que ESCALA com lotação (ingresso)
  da que é fixa (patrocínio, cota de bar).

Mas o pedido estava certo pela metade que importa: **o lugar estava errado**. A
marca vivia em cada linha de `receita_evento`, o que obrigava a responder a mesma
pergunta em todo lançamento. Ela é propriedade da CATEGORIA — "Bilheteria" é
sempre bilheteria, "Bar" nunca é.

Mudou de tabela. Ganhos em cadeia: marca-se uma vez em Cadastros, a grade perde
uma coluna inteira (justamente a que aparecia cortada como "Bilheter"), e o
cálculo continua igual porque quem soma nunca soube de onde vinha o booleano.

**A armadilha estava na migration.** `db:generate` produziu exatamente isto:

```sql
ALTER TABLE categoria ADD COLUMN eh_bilheteria boolean DEFAULT false NOT NULL;
ALTER TABLE receita_evento DROP COLUMN eh_bilheteria;
```

ADD e DROP, nessa ordem, **sem nada no meio**. Contra banco com dado isso perde
toda a marcação em silêncio: a coluna nova nasce `false` para todo mundo e a
antiga é derrubada logo depois. O gerador não tem como inventar o passo de
migração de dado — ele compara schemas, não intenções.

O `UPDATE ... WHERE EXISTS` entrou à mão entre os dois (`EXISTS` e não `JOIN`:
basta UMA receita marcada para a categoria contar, e com `JOIN` a mesma
categoria apareceria repetida). Conferido no banco depois de aplicar: Bilheteria
herdou `true`, as outras `false`, a coluna antiga sumiu.

**Regra que fica: toda migration que MOVE dado precisa ser lida antes de rodar.**
Migration gerada é confiável para adicionar e para remover; para mover, ela só
escreve as duas pontas.

Um detalhe de leitura que apareceu de brinde: o repo de eventos passou a precisar
de `innerJoin` com `categoria`, que antes não existia ali. `innerJoin` e não
`leftJoin` porque `categoria_id` é `NOT NULL` — um `leftJoin` devolveria `null`
num campo booleano e esconderia dado corrompido em vez de estourar.

---

### 1.29 Encadear `verificar | grep && commit` deixou lint quebrado entrar

Rodei `npm run verificar 2>&1 | grep -E "error|passed" && git add -A && git commit`.
O `grep` **achou** a linha de erro, devolveu 0, e a cadeia seguiu felizmente até
o commit. O lint estava vermelho (um import de `boolean` que ficou ocioso quando
`receita_evento` perdeu a última coluna booleana) e o commit entrou assim.

O erro é de raciocínio, não de shell: o código de saída do `verificar` tem que
vir do `verificar`, não de um filtro colocado depois dele. Corrigido com
`npm run verificar > log 2>&1; echo "exit=$?"` e lendo o log em seguida.

Vale para qualquer portão de qualidade encadeado: **um filtro no meio do pipe
troca o veredito pelo resultado da busca.**

---

### 1.30 Tabela nova custa seis integrações; coluna nova custa zero

O pedido era registrar venda externa — camarote e pacote vendidos no pix ou no
direct — em aba própria, com lançamentos individuais e espaço para anotar
contexto. A escolha natural parecia uma tabela `venda_externa`.

Custo real dessa escolha, contado antes de escrever: o dinheiro dela precisaria
entrar na receita do evento em **seis** lugares — cartões do evento,
comparativo, Início, exportação CSV, ponto de equilíbrio e apuração mensal.
Esquecer um significa dinheiro que não aparece; somar em dois significa dinheiro
que aparece duas vezes, que é pior porque ninguém desconfia de um número maior.

Venda externa **é** uma receita. Duas colunas em `receita_evento`
(`comprador`, `observacoes`) entregaram o mesmo recurso com zero linha de
cálculo nova — a Receita do evento subiu sozinha de 237.000 para 249.800 assim
que a seed gravou as vendas.

A aba continua sendo uma aba, com lançamento individual e cartão com texto
longo. O que mudou foi só o lugar do dado. **A diferença entre as duas abas é de
FORMA, não de dado**, e as duas usam a MESMA chave de cache: registrar numa
aparece na outra no mesmo quadro. Duas chaves para o mesmo recurso produziriam
duas verdades na mesma tela.

A regra que fica: antes de criar tabela para um conceito que já tem casa, conte
em quantos lugares o número dela vai precisar ser somado. Se a resposta for mais
que um, a tabela nova é dívida disfarçada de organização.

---

### 1.31 O filtro que adivinha erra, e a primeira captura mostrou

A aba de vendas nasceu filtrando por CATEGORIA, com padrão na primeira que não
fosse bilheteria. Parecia razoável. A primeira captura de tela mostrou o
resultado: caiu em "Bar", e **"consumo de bar — R$ 50.440" apareceu listado como
venda externa.** Não é: é receita agregada do bar da festa.

O erro não era o padrão, era o critério. O que separa venda externa de receita
agregada não é a categoria, é **ter dono**: camarote vendido no direct tem
comprador e tem anotação, consumo de bar não tem nem um nem outro. Trocado o
filtro para "tem `comprador` ou `observacoes`", o critério passou a se definir
sozinho — sem mais um booleano por categoria e sem adivinhar pelo nome.

É o mesmo erro de forma que eu já tinha recusado em `canal_post` (um campo que
adivinha se o texto é @ ou telefone) e no mesmo dia cometi aqui. Adivinhar é
tentador porque economiza um campo; o preço é errar em silêncio.

Duas consequências que o critério novo trouxe e que precisaram de resposta:

- Linha recém-criada nasce com os dois campos vazios, então **não passaria no
  próprio filtro** e desapareceria no instante em que fosse criada. Um conjunto
  local de ids a mantém visível até ganhar conteúdo. É estado de interface e não
  precisa sobreviver a recarga: depois dela, uma linha sem comprador e sem
  anotação de fato não é venda registrada — é linha de receita, e está na aba
  Receitas.
- O seletor do cabeçalho deixou de ser filtro e passou a dizer onde entra a
  PRÓXIMA venda. Ganhou rótulo explícito ("nova em"), porque seletor ao lado de
  uma lista é lido como filtro por padrão.

---

### 1.32 Três medições ruins me fizeram duvidar de código que funcionava

Nesta rodada, três vezes eu concluí que algo estava quebrado por causa do
instrumento, não do código:

1. **Contar `<li>` do documento inteiro.** Testando o filtro por categoria em
   contas a pagar, contei todos os `<li>` da página: 17 antes, 17 depois do
   clique. Conclusão aparente: o filtro não funciona. Os 17 incluíam barra
   lateral e abas. Contando dentro do `<ul>` certo, a lista foi de **9 para 2**.
2. **`element.click()` em Radix Tabs.** O Trigger do Radix ativa em
   `pointerdown`, não no `click` sintético. O script informava "clicado", a aba
   não trocava, e a captura saía da aba errada com aparência de sucesso. A
   solução é `Input.dispatchMouseEvent` pelo CDP, que entra como entrada de
   usuário de verdade — e, depois do clique, **conferir qual aba ficou ativa** em
   vez de confiar no clique.
3. **Medir `<select>` por `textContent`** (já registrado em 1.25): devolvia a
   soma de todas as opções.

O padrão é sempre o mesmo: o instrumento mede outra coisa e a resposta errada
vem com cara de certeza. A defesa que funcionou nas três foi **verificar o
estado que importa depois da ação** — `aria-pressed`, `data-state="active"`,
contagem dentro do contêiner certo — em vez de assumir que a ação surtiu efeito.

---

### 1.33 `db:generate` exige TTY quando a mudança parece renomeação

Ao transformar `evento.local` (texto) em `evento.local_id` (FK para a tabela
nova `local`), o `drizzle-kit` parou com:

```
Error: Interactive prompts require a TTY terminal
```

Ele vê uma tabela nova chamada `local` e uma coluna sumindo chamada `local` e
pergunta se é renomeação. Aqui não há terminal para responder, e não há como
pré-responder pela linha de comando.

A saída foi **dividir em dois passos sem ambiguidade**, e o resultado ficou
melhor que a intenção original:

- **0006** cria a tabela, adiciona `local_id` e — à mão — MIGRA O DADO: um
  `local` por nome distinto por organização, com `trim`, ligando cada evento ao
  seu. Nada é derrubado aqui.
- **0007** derruba a coluna de texto, agora que o dado já está do outro lado.

O passo de dado tinha de ser escrito à mão de qualquer jeito (regra da seção 10,
aprendida em 1.28). O que a divisão deu de graça foi uma migration reversível na
prática: entre a 0006 e a 0007 o banco tem as duas fontes, e dá para conferir
antes de perder a antiga. Conferido: 4 locais, 14 eventos ligados, zero órfãos.

Um detalhe do UPDATE que não é decorativo: ele casa `local.organizacao_id =
evento.organizacao_id`. Sem isso, duas produtoras com uma casa de mesmo nome
cruzariam dado entre tenants — numa migration, que roda como dono das tabelas e
portanto **fora do RLS**.

---

### 1.34 O teste de isolamento pegou o repository novo, como devia

Ao criar `locais/repository`, o `npm run verificar` falhou em:

```
cobertura > todo repository do projeto está coberto por este teste
```

Não foi obstáculo, foi a guarda funcionando exatamente como projetada (seção 5):
módulo novo entra com repository descoberto e o CI continuaria verde — que é
como vazamento entre tenants chega em produção.

A cobertura nova testa leitura E escrita cruzadas: `listar` não traz o local
alheio, `porId` devolve null, e `atualizar`/`excluir` devolvem `false` em vez de
estourar — que é o comportamento correto do filtro por `organizacao_id` quando o
id é de outra organização.

---

### 1.35 O rótulo que não cabe na tela não serve, mesmo sendo o pedido

O pedido foi trocar a etiqueta "Pendente" clicável por um botão escrito "Marcar
como pago". Implementei literalmente, e a captura mostrou o botão **cortado**.

Não era a coluna: era a tabela inteira passando da largura da janela. Com
`table-layout: fixed` (1.25), a frase exigia 9rem de coluna, o `min-width` subia
junto, e a 1500px o botão ficava fora da área visível — precisando de rolagem
horizontal para alcançar a ação mais usada da tela.

Troquei por "Pagar". Cumpre a mesma intenção do pedido (ação explícita com verbo,
em vez de chip enigmático que só se descobre clicando) e devolve 5rem ao resto da
grade: a rolagem caiu de 142px para 16px. A frase inteira ficou no `title`.

A regra: **em grade de largura fixa, rótulo de controle compete com dado.** Antes
de escolher a palavra, olhe quanto ela custa em coluna — e meça, porque a conta
não é o texto, é o texto mais padding mais o `min-width` que ele empurra.

---

### 1.36 Rota nova em `next dev` finge bug na primeira visita

O seletor de local apareceu como "Sem local definido" num evento que claramente
tem local. Parecia falha do preenchimento.

Não era: `/api/locais` era rota recém-criada, e a primeira requisição a ela
COMPILA sob demanda. A captura aconteceu nesse intervalo, com a lista de opções
ainda vazia. Repetido com a rota quente, o seletor mostra "Galpão 7" com as cinco
opções.

É a seção 7 outra vez, agora numa forma nova: já estava documentado que os
"segundos de lentidão" são compilação do `next dev`, mas não que isso **produz
estado de tela falso** em teste automatizado. Toda captura de rota ou componente
recém-criado precisa de uma passada de aquecimento antes de valer como
evidência.

---

### 1.37 Taxa de canal: guardada, mostrada, e ainda FORA do resultado

O design system trouxe canal com tipo (`venda` / `divulgacao`) e taxa ("Ingresso online
8%"). A coluna `canal_post.percentual_taxa` existe, a tela Canais mostra quanto cada canal
cobrou no mês, e `receita_evento.canal_id` diz por onde cada receita entrou.

O que **não** existe: a taxa descontada do resultado do evento. Foi de propósito. Descontar
muda o número de seis lugares ao mesmo tempo (cartões do evento, Início, comparativo, CSV,
ponto de equilíbrio, mensal — a mesma lista de 1.30), e o sistema já tem um jeito de
representar taxa de venda: custo PERCENTUAL sobre a receita (`tipo_valor = 'percentual'`), que
entra em todas as seis contas. Ligar a taxa do canal também ao resultado **cobraria a mesma
taxa duas vezes** em quem já lança "taxa da plataforma" como custo — e ninguém desconfia de um
resultado menor.

Para ligar de verdade, a decisão de produto é escolher UMA das duas representações: ou a taxa
do canal gera o custo percentual sozinha (e o lançamento manual some), ou fica só informativa.
Até lá, o rodapé da tela Canais avisa que a taxa "ainda não é descontada" do resultado, e o
cálculo é o de sempre.

---

### 1.38 O design system mudou estrutura, não só aparência

O pedido foi "o design está certo; se divergir em feature ou estrutura, priorize ele". A
migration `0008_design_system.sql` é o que isso custou no banco, e tem passos de DADO escritos
à mão entre o `ADD` e o resto (1.28):

- **`rascunho`** entrou em `status_evento`. Evento em rascunho é o que ainda não foi fechado com
  ninguém — antes de "planejado".
- **`categoria.uso`** (`evento` | `fixo` | `ambos`). A grade do evento só oferece categoria de
  evento; o mensal, só de fixo. A migration INFERE o uso de quem já existia pelo que cada
  categoria tem lançado — marcar tudo como `ambos` teria sido seguro e inútil.
- **Paleta de identidade trocou de oito para seis cores.** Os slugs antigos foram remapeados
  no banco (`indigo → violeta`, `turquesa → lima`, `coral → rosa`, `azul → lilas`,
  `ardosia → neutra`) e `lib/cores.ts` mantém o mesmo mapa para qualquer valor que escape.
- **Pagamento parcial** (resolve 2.19 a): `custo_evento.valor_pago_centavos`. O status continua
  binário — "Parcial" é DERIVADO (pendente com pago > 0), sem terceiro valor no enum. "Em
  aberto" passou a ser devido − pago em toda parte que soma pendência.
- **Comprovante de pagamento: só a forma.** `comprovante_nome` e `comprovante_url` existem, o
  seletor aceita PDF e imagem até 10 MB (`custos/comprovante.ts`), e só o NOME é gravado — a URL
  fica nula. Upload continua fora do escopo (seção 2 da especificação); o que falta para ligar é
  o armazenamento, não o desenho.
- **Receita tem canal** (`receita_evento.canal_id`, `on delete set null`).
- **Excluir evento arquiva.** O botão diz "Excluir" porque é o que a pessoa quer; o dado fica,
  porque o comparativo precisa dele.

---

### 1.39 Foto do cartaz: pré-estrutura, com prévia que diz que não salva

O desenho da tela Eventos (modo Cartaz) põe "Adicionar foto" em cada evento. Upload continua
fora do escopo, então a foto seguiu o molde do comprovante (1.38):

- `evento.capa_url` existe (migration 0009) e fica nula; o cartaz já troca a arte gerada pela
  foto quando a URL aparecer.
- `eventos/capa.ts` valida tipo (JPG, PNG, WebP) e tamanho (5 MB).
- O botão abre o seletor e mostra uma **prévia local** (`blob:`), com um aviso dizendo com todas
  as letras que ela some ao recarregar. Sem o aviso, a pessoa acharia que salvou.

Para ligar: armazenamento que devolva URL, rota que grave `capa_url` pelo service de eventos, e
a prévia local vira o estado otimista da mutação.

Sem foto, o cartaz não é placeholder: a arte vem da cor de identidade (dois focos de luz, dois
brilhos, retícula de impressão), com posições sorteadas a partir do id do evento — mesma festa,
mesmo cartaz, no servidor e no cliente (`ui/cartaz.tsx`).

---

**Superado em 2026-11-13 pela 1.46**: a foto sobe de verdade. A prévia local virou o estado
otimista do envio, como este item previa.

---

### 1.40 O cartaz cancelado cobria os próprios selos

No modo Cartaz, o evento cancelado aparecia SEM o selo de data e sem "Cancelado", e com a arte
terminando num corte seco. Os elementos estavam no DOM, visíveis pelo CSS.

A causa é regra de pintura, não de layout: `filter` (o cinza do cancelado) e `opacity < 1` (a
retícula) criam contexto de empilhamento, e o navegador pinta esses elementos junto dos
POSICIONADOS — depois de tudo o que não é posicionado. A arte do cancelado passava por cima dos
selos (não posicionados) e do degradê de base. Nos outros cartões o degradê também ficava
embaixo da retícula; só não saltava aos olhos.

Correção: todas as camadas da arte e o conteúdo por cima dela são `relative`, e aí vale a ordem
do código. A regra, para qualquer pilha em `grid-area: 1/1`: **se uma camada tem filter, opacity
ou transform, todas as camadas da pilha precisam ser posicionadas.**

---

### 1.41 O papel padrão do Neon ignora RLS, e a região da função muda tudo

Dois achados do primeiro deploy, que só aparecem fora da máquina de desenvolvimento.

**a) `neondb_owner` tem `BYPASSRLS`.** O Neon entrega UM papel, e a documentação não diz isso em
lugar nenhum visível: `select rolbypassrls from pg_roles where rolname = 'neondb_owner'` devolve
`true`. Papel com `BYPASSRLS` **não é alcançado nem por `FORCE ROW LEVEL SECURITY`** — a cláusula
força o DONO da tabela a respeitar a policy, não quem tem o atributo de bypass.

Consequência direta: apontar `DATABASE_URL` para `neondb_owner` deixa o sistema com UMA camada de
isolamento, a do `where` do repository, e as policies viram decoração. A separação em
`camarim_app` (sem `BYPASSRLS`, sem posse das tabelas) **é obrigatória no Neon, não cautela** —
e é o que `scripts/migrar.ts` garante com `garantirPapelDeAplicacao`.

O script também teve de mudar ali: ele fazia `alter role ... nosuperuser nobypassrls` sem
condição, e o Neon recusa com `42501` mesmo quando se tenta REMOVER um atributo que o papel não
tem. Agora ele lê `pg_roles` primeiro e só retira o que de fato está lá.

**b) A função da Vercel tem de ficar na mesma região do banco.** Com o banco em `sa-east-1` e a
função no padrão `iad1` (Virginia), `/eventos` levava **~1,06 s**; em `gru1` (São Paulo),
**170–250 ms**. Não é limite de plano: é a ida e volta até os Estados Unidos, multiplicada pelas
1–2 consultas que `getContextoOrg` faz mais as da própria rota. `vercel.json` fixa `gru1`.

---

### 1.42 O fuso da organização nunca foi lido, e o RLS escondia isso

`lib/tenant.ts` montava o contexto numa consulta só: `member` e `organization` com `leftJoin` em
`perfil_organizacao`, tudo dentro de `semEscopo`.

As duas primeiras são tabelas do Better Auth e estão **fora** do RLS de propósito — são lidas no
login, antes de existir organização ativa. `perfil_organizacao` **não**: ela tem coluna
`organizacao_id`, então `rls.sql` a varre e protege como qualquer tabela de dados. Sem
`app.organizacao_id` setado, a policy nega, e um `leftJoin` que não casa **não levanta erro**:
devolve NULL em todas as colunas da tabela ausente, calado.

O que isso produzia, por meses:

- `contexto.timezone` caía **sempre** em `TIMEZONE_PADRAO`.
- `contexto.nomeFantasia` era **sempre** null — o nome curto da barra lateral nunca apareceu.

E o jeito mais cruel: a tela de Configurações mostrava o fuso **certo**, porque ela lê pelo
service, que usa `comOrg`. Gravava certo, exibia certo, e o resto do sistema calculava dia civil
em São Paulo. Para uma produtora em Manaus, a virada do dia — e portanto o mês inteiro, o
comparativo e o mensal — sairia deslocada. É exatamente o cenário que a seção 6 do CLAUDE.md
descreve ao fechar a lista de fusos: "um fuso digitado errado desloca o mês inteiro sem ninguém
perceber".

**Por que ninguém viu.** O único ambiente de teste é São Paulo, onde o valor certo e o valor
padrão são o mesmo byte. O bug só se revelou quando os ajustes de tela passaram pelo mesmo
caminho: ali o padrão (`true`, mostrar tudo) também mascarava, mas `onboardingEm` não — ele vinha
null, o questionário de boas-vindas reaparecia a cada acesso, e **isso se vê**.

**Correção:** dois passos. O vínculo em `semEscopo` (tabelas sem RLS, como tem de ser) e o perfil
num `comOrg` logo depois. Custa uma segunda ida ao banco, dentro do orçamento de 1–2 por
requisição que a seção 7 do CLAUDE.md documenta, e `cache()` a deduplica.

**A lição, que vale além deste caso:** falha fechada de RLS num `leftJoin` não parece falha —
parece ausência de dado, e ausência de dado cai no padrão. Toda leitura de tabela com
`organizacao_id` passa por `comOrg`, **inclusive a que monta o próprio contexto**.

O teste de integração trava isso, e o fuso do cenário de teste passou de `America/Sao_Paulo` para
`America/Manaus`: fuso de teste igual ao padrão não distingue "li o valor da organização" de
"caí no padrão calado", e foi essa coincidência que escondeu o bug.

---

### 1.43 Prettier não é deste projeto

O código é formatado à mão, em ~100 colunas, sem ponto e vírgula e com aspas simples. **Não há
`.prettierrc` e o pacote não é dependência.** Rodar `npx prettier --write` sem opções usa o padrão
dele — 80 colunas, ponto e vírgula, aspas duplas — e reescreve o arquivo inteiro: um diff de 900
linhas onde a mudança real eram 40, impossível de revisar.

Aconteceu nesta rodada e foi desfeito com `git checkout` dos arquivos afetados, reaplicando as
mudanças sobre a formatação original. Se algum dia valer adotar o Prettier, que seja com config
versionada e num commit só de formatação, separado de qualquer mudança de comportamento.

---

### 1.44 O registro de atividade é escrito pelo banco, e ninguém o apaga

Pedido do dono do produto como recurso de segurança: ver cada alteração feita na organização,
com quem fez e quando. As colunas `criado_por`/`atualizado_por` já existiam, mas guardam só o
ÚLTIMO autor, e nada da exclusão.

**Gatilho, não código no service.** `auditoria.sql` liga o gatilho `auditar` em toda tabela com
`organizacao_id`, pela mesma varredura por convenção do `rls.sql`. Anotar no service exigiria
lembrar em cada uma das dezenas de funções que escrevem, e a primeira esquecida seria justamente a que
alguém usaria para mexer sem deixar rastro. O gatilho também pega o que não passa por service:
seed, script e cascata (excluir uma pessoa limpa o `pessoa_id` dos custos, e isso aparece).

**O autor viaja na transação.** `comOrg()` passou a aceitar o contexto inteiro e seta
`app.usuario_id` junto com `app.organizacao_id`, os dois locais à transação. Os services
passam `contexto`; script e teste ainda podem passar só o id da organização, e a escrita entra
como "Sistema".

**Só se acrescenta, em duas camadas.** O RLS da tabela tem policy de SELECT e INSERT e nenhuma
de UPDATE ou DELETE — por isso `rls.sql` pula esta tabela, já que a policy genérica dele vale
para todos os comandos. E `migrar.ts` revoga UPDATE, DELETE e TRUNCATE do papel da aplicação
DEPOIS do grant geral, a cada migração. O teste de integração prova as duas coisas.

**Quatro armadilhas que o desenho já evita:**

1. **Excluir a organização.** A cascata dispara o gatilho em cada linha, e a anotação apontaria
   para uma organização que está sendo apagada (violação de chave). O gatilho confere se a
   organização ainda existe e, se não, não anota nada.
2. **Ruído de ordem.** Arrastar uma linha regrava `ordem` em dezenas de linhas. `ordem` e as
   colunas de carimbo são ignoradas, e alteração que só mexeu nelas não vira registro.
3. **Membro e convite** são tabelas do Better Auth, sem `organizacao_id` e mexidas fora de
   `comOrg`. Entram pelos `organizationHooks` do plugin (`lib/registro-de-equipe.ts`). Remover
   membro e mudar papel não dizem QUEM agiu, então o autor vem da sessão da requisição.
4. **Paginação.** `now()` tem microssegundos e o `Date` do JavaScript, milissegundos: um cursor
   convertido para `Date` repetiria ou pularia linhas. O cursor é o texto do banco.

**Não há histórico anterior a 2026-11-12.** O registro começa quando o gatilho é ligado; a tela
vazia diz isso.

---

### 1.45 Acesso por evento: o banco recorta, e as policies só podem fechar

Pedido do dono do produto: escolher, para cada membro, quais eventos ele vê, e se edita ou só
lê cada um. Caso típico: o promoter que cuida da "Sexta Baile" não deve ver o cachê de outra
festa nem o aluguel da casa.

**Por que no banco, e não no service.** A pergunta "quais eventos" está em toda leitura — Início,
Comparativo, Contas a pagar, CSV, ponto de equilíbrio, a lista, a busca. Filtrar no service
seria repetir um `where` em cada uma, e o primeiro esquecido mostraria o dinheiro de uma festa
para quem não devia vê-la. No banco, toda tela recorta sozinha, inclusive as que ainda não
existem.

**As policies são RESTRICTIVE.** O Postgres junta permissivas com OU e restritivas com E.
`rls.sql` continua dando a porta da organização (permissiva); `acesso.sql` só acrescenta
restritivas. Consequência que vale ouro: **nenhum erro em acesso.sql abre dado de outra
produtora** — no pior caso, esconde dado demais da própria.

**Falha fechada para tabela nova.** A varredura classifica toda tabela com `organizacao_id`:
as do evento (recorte por evento), os cadastros e o perfil (o restrito lê, não escreve), as de
regra própria, e o RESTO — que recebe "membro restrito não toca". Tabela nova que ninguém
classificou fica invisível para o restrito, em vez de aparecer inteira.

**Funções `security definer`** (`usuario_restrito`, `papel_no_evento`, `papel_na_campanha`,
`pode_gerir_acessos`) leem `membro_restrito`, `acesso_a_evento` e `member` sem passar pelas
policies. Sem isso, a policy de `acesso_a_evento` consultaria a própria tabela e entraria em
laço. Elas só devolvem booleano ou papel, e só sobre a própria transação. `(select …)` em volta
de `usuario_restrito()` vira initPlan: o Postgres calcula uma vez por consulta, não por linha.

**Cinco decisões que o desenho tomou:**

1. **Sem autor, ninguém é restrito.** Seed, script e a leitura do perfil em `getContextoOrg`
   rodam sem `app.usuario_id` e passam. É o mesmo "Sistema" do registro de atividade (1.44) e só
   existe no servidor. Todo service de tela passa o contexto (1.44), então todo pedido de tela
   tem autor.
2. **O dono nunca é restrito**, nem com uma linha esquecida em `membro_restrito`: a função
   confere `member.role`. Ele é quem destrava; trancá-lo deixaria a produtora sem saída.
3. **Só o dono concede.** Escrever em `membro_restrito` e `acesso_a_evento` exige
   `pode_gerir_acessos()`. O restrito não se libera, e o gestor também não.
4. **Membro restrito não cria, não duplica, não arquiva e não exclui evento.** A ideia inicial
   era "quem cria ganha acesso", mas o INSERT do evento é checado antes de existir liberação
   para ele, e as saídas (gatilho que se auto-concede, chave adiada) abriam caminho para alguém
   se dar acesso a evento alheio. Criar evento é ato da produtora; o dono cria e libera.
5. **Papel `member` por baixo.** "Por evento" grava a restrição E rebaixa o papel para
   `member`. Se a restrição sumir por qualquer motivo, a pessoa cai em "só vê", nunca em "edita
   tudo". A ordem das duas escritas segue o mesmo princípio: restringe antes de trocar o papel,
   e troca o papel antes de liberar.

**A tela só não oferece o que o banco recusaria.** `podeExecutar` (lib/papeis.ts) ganhou o
membro restrito; Cadastros e Mensal somem do menu e respondem 404; o "cadastrar novo" dentro
das grades some (`usePodeCadastrar`); a página do evento pergunta o papel à MESMA função das
policies (`papel_no_evento`), para tela e banco nunca discordarem. Recusa de policy (42501)
vira 403 com mensagem em `lib/api.ts`, nunca 500.

**Contas a pagar da organização** fica só leitura para o restrito: a fila mistura eventos, e
pagar se faz na aba do próprio evento, onde o papel é um só.

**Armadilha que apareceu no caminho:** excluir um USUÁRIO apaga em cascata as liberações dele,
e o gatilho do registro (1.44) tentava anotar essa exclusão sem contexto de organização — a
policy recusava a anotação e, com ela, a exclusão do usuário inteira. O gatilho agora não anota
o que chega fora do contexto da própria organização (só cascata de tabela sem RLS chega assim).

**A integridade da liberação** tem chave composta: `acesso_a_evento (evento_id, organizacao_id)`
referencia `evento (id, organizacao_id)` (constraints.sql). A chave simples só garantia que o
evento existe, não de quem ele é.


---

### 1.46 Imagens: o servidor recomprime tudo, e o Blob é público de propósito

Pedido do dono do produto (2026-11-13): subir a logo da produtora e a foto do cartaz. Upload
estava na lista "fora do escopo" da especificação; entrou SÓ para esses dois usos. O comprovante
de pagamento (1.38) continua guardando só o nome do arquivo.

**Onde mora.** Vercel Blob, store `camarim-blob`, região GRU1. O store foi criado com o prefixo
`BLOBCAMARIM_`, e o SDK só conhece os nomes sem prefixo — `lib/armazenamento.ts` passa a
credencial de mão: token, se houver; senão OIDC (a função da Vercel tem o token dela) com o
`storeId`. Sem segredo guardado em variável. Em desenvolvimento, sem Blob, a imagem vai para
`.armazenamento-local/` (fora do git), servida por `/api/arquivos-locais`, que responde 404 em
produção e não deixa o caminho sair da pasta.

**O arquivo que chega nunca é o que se guarda.** `lib/imagem.ts` decodifica com o `sharp` e
codifica de novo em WebP. Isso recusa o que não é imagem (extensão e `Content-Type` são o que
o cliente diz), recusa SVG (imagem que roda script), joga fora EXIF e GPS da foto de celular
(depois de usar a orientação), barra a bomba de descompressão (`limitInputPixels`) e reduz
ao tamanho em que a imagem é mostrada: 1600×2000 no cartaz, 512×512 na logo. Uma foto de 8 MB
vira ~150 KB; o plano grátis do Blob tem 1 GB.

**Público, com nome impossível de adivinhar.** O Blob público serve a URL a quem a tiver, como
qualquer site. Logo e cartaz são feitos para serem vistos; o caminho é
`organizacoes/<org>/<logo|capa>/<uuid>.webp`. Nada financeiro passa por aqui — e não deve
passar: comprovante de pagamento, se um dia subir, vai para store PRIVADO.

**Nome novo a cada envio, nunca sobrescrever.** O cache é de um ano. Trocar o conteúdo debaixo
de uma URL deixaria a foto velha no navegador e na CDN por horas.

**A ordem não deixa lixo nem buraco.** Recomprime, guarda a imagem nova, grava a URL; se a
gravação falhar (sem permissão, evento de outro), apaga a imagem recém-subida. A antiga só sai
depois que a nova está no banco. Apagar é melhor esforço: imagem órfã custa centavos, um erro
desfazendo a troca custaria a confiança. Excluir a ORGANIZAÇÃO apaga tudo dela no Blob
(`afterDeleteOrganization`), porque a cascata do banco não alcança o armazenamento.

**Duplicar evento não copia a foto.** Cada edição tem a sua arte, e duas linhas apontando para o
mesmo arquivo apagariam uma a do outro ao trocar.

**Quatro MB por envio, e a tela reduz antes.** O limite de corpo de uma função da Vercel é 4,5 MB.
`enviarImagem` (lib/http.ts) reduz no navegador a foto acima de 1,5 MB; o servidor reduz de
novo e é quem decide. O limite mora em `lib/tamanho-de-imagem.ts`, sem import: `lib/api.ts`
é carregado por toda rota e não pode puxar o `sharp` junto.

**Quem pode.** Logo: dono e gestor (`gerenciar_cadastros`). Foto do cartaz: quem edita o evento
(`editar_evento`) — e o RLS do UPDATE confere evento a evento para o membro restrito (1.45). Na
lista de eventos, o botão de foto segue o `podeEditar` da página (criar evento), então o membro
restrito editor ainda não troca a foto pela lista.

**Sem armazenamento neste ambiente** (produção sem Blob ligado), o botão abre o "Em breve" em vez
de fingir, como as funções de e-mail.


---

### 1.47 Revisão de front em sete larguras: o layout decidia pela JANELA, e quem manda é o CONTEÚDO

Disparada por um print do Daniel (2026-11-16): na grade de custos, num notebook, "Pagar",
"valor" e "Mover…" desenhados uns sobre os outros na coluna Situação. E, na landing, "coisas
piscando". A revisão rodou um script CDP contra o build em 390, 820, 1024, 1280, 1366, 1536 e
1920px, em todas as telas, nas abas do evento nos dois modos e com o mouse sobre cada linha de
grade. Primeira rodada: 278 achados. Última: um, falso positivo (o "+" girado do FAQ).

**A causa de fundo: breakpoint de janela num app com barra lateral.** Com a barra de 264px, a
janela de 1024 deixa ~760px de conteúdo — e os `lg:` já abriam duas colunas ali, as tabelas já
mostravam oito colunas. O que se via: o nome do evento virava uma letra ("B", "S") na Agenda,
no Comparativo e na lista de Eventos; o nome da pessoa idem; o painel de Membros espremido.
Duas mudanças de sistema:

1. **A barra lateral aparece a partir de `lg` (1024px)**, não de `md`. Abaixo, cabeçalho e barra
   de baixo, com o conteúdo na largura inteira. A barra de baixo ganhou **"Mais"**, com o resto
   da navegação — no celular não havia caminho até Comparativo, Mensal e três cadastros.
2. **Layout de conteúdo usa container query.** O `<main>` é `@container`; duas colunas, troca
   de tabela por lista e colunas de apoio decidem por `@2xl`/`@3xl`/`@4xl`/`@5xl` (42/48/56/
   64rem de CONTEÚDO). Tabela de leitura: lista empilhada abaixo de `@4xl`; margem, público,
   pagantes, ticket e horário só a partir de `@5xl`. O nome tem a linha dele; a etiqueta de
   situação desce para junto do local — lado a lado, quem encolhia era o nome.

Cuidado ao mexer: `container-type` aplica *layout containment*, e `position: fixed` dentro do
`<main>` passa a se posicionar pelo `<main>`. Hoje nada fixo mora ali (os avisos ficam no
provedor; os modais vão por portal). Elemento fixo novo dentro de página: use portal.

**O bug do print.** A coluna de ações é a ÚNICA sem largura (seção 8) e o conteúdo dela é
alinhado à direita. O mínimo da tabela (66rem) somava as colunas declaradas e esquecia as
ações — e a coluna Categoria do modo Lista. Num notebook sobrava quase zero, e as ações
transbordavam PARA A ESQUERDA, por cima da Situação. Agora o mínimo é a soma de tudo, ações
incluídas, calculada pelos mesmos ajustes que ligam as colunas; e o "Mover…" (um `<select>` de
6rem) virou botão de ícone com o menu do sistema (`grades/mover-para-categoria.tsx`).

**O bug que nenhuma captura mostraria.** No modo Lista das receitas, o rodapé "Total" tinha
`colSpan={3}` onde eram 2. A tabela ganhava uma oitava coluna fantasma e, com `table-layout:
fixed`, as duas colunas sem largura dividiam a sobra: a de ações ficava com metade. A auditoria
agora confere, em toda tabela, se cada linha soma as colunas do cabeçalho.

**Toque não tem hover.** As ações de linha nascem `opacity-0` e acendem com o mouse; num tablet
ficavam invisíveis para sempre. Uma regra global em globals.css (`@media (hover: none)`) as
mostra dentro do conteúdo. Vale para as que alguém criar depois.

**A landing piscava por três motivos somados**, todos de custo POR QUADRO:
- um `<svg>` com `feTurbulence` AO VIVO cobrindo o herói (o grão) — recalculado a cada vez que
  algo por cima se mexia. Virou imagem de fundo, gerada uma vez;
- dois fachos de 1500px com `blur(42px)` girando — o desfoque refeito a cada quadro. Parados;
- peças de `.vidro` (com `backdrop-filter`) flutuando — o desfoque do fundo refeito a cada
  quadro. Viraram `.vidro-parado`, quase opaco e sem backdrop.
E um motivo de percepção: vinte barras que encolhiam a quase zero e cresciam de novo a cada
6s, e avisos que sumiam e voltavam a cada 8s, liam como piscar. Agora crescem e entram UMA vez.
As flutuações continuam: só mexem em `transform`, e o compositor move a camada pronta. Medido
com CPU a 4×: ~37% mais quadros e ~30% menos recálculo de estilo, sem contar a GPU.

**Ficou para o roadmap** (ROADMAP.md, seção 1): a auditoria no repositório e no CI, o
seletor de organização abaixo de 1024px, a descrição grudada quando a grade completa rola de
lado num 1366, e o resto das melhorias de qualidade de vida.


---

### 1.48 As melhorias de interface do roadmap: o que foi difícil e o que se decidiu

Pedido do dono do produto (2026-11-18): fazer todo o roadmap de interface que a revisão de front
(1.47) levantou. Os doze itens entraram. O que merece registro é o porquê de cada escolha — quase
todas tinham um caminho óbvio que estava errado.

**1. Preferência de tela num COOKIE, não no localStorage.** Cartaz ou Tabela, Pastas ou Lista,
filtro de Contas a pagar, ordem do Comparativo, densidade da grade. Com localStorage a tela nasce
no padrão e troca um quadro depois — a lista "pulava" de Cartaz para Tabela a cada visita. O
cookie é lido no layout do servidor, e a página já sai no modo certo (`lib/preferencias.ts`).
O cookie é texto que qualquer um forja: a leitura limita tamanho, formato e chaves, e o gancho
(`usePreferencia`) ainda confere o valor contra a lista do que é válido. Não vai para o banco.

**2. Quem lê a mesma preferência muda junto.** Custos e Receitas ficam montadas ao mesmo tempo
(abas, 1.17). Com `useState` por componente, compactar uma deixava a outra no modo antigo. O
provedor virou um armazém com assinatura (`useSyncExternalStore`).

**3. Coluna grudada precisa de fundo OPACO.** A descrição da grade gruda à esquerda quando ela
rola de lado. Fundo transparente mostraria o que rola passando por baixo; fundo opaco apagaria
a cor da linha (hover, cabeçalho de grupo). Saída: a cor da linha virou a variável
`--tinta-da-linha`, pintada como camada por cima do fundo do painel. E as linhas de grupo e de
total, que tinham a descrição numa célula de duas ou três colunas, foram divididas — a parte
grudada tem de ter a mesma largura em toda linha. A soma de colunas por linha continua igual, e
a auditoria confere (1.47).

**4. "Desfazer" adia a exclusão; não recria a linha.** A alternativa — excluir na hora e, no
desfazer, criar de novo — trocaria o id, sujaria o registro de atividade com "excluiu" e
"criou" e perderia o que pendurava na linha. Então a linha some da tela e o DELETE só sai depois
de 6,5s (`grades/exclusao-adiada.ts`). Três cuidados que o desenho exigiu: o relógio mora fora
do componente (trocar de aba não cancela a exclusão); a linha pendente fica escondida de toda
leitura, porque uma busca do servidor nesses segundos a devolveria; e fechar a aba dispara as
pendentes no `pagehide` com `keepalive`. O que sobra de risco: fechar a aba SEM rede no meio da
espera perde a exclusão, e a linha volta na próxima visita. É o lado seguro do erro.

**5. Atalho com modificador vale digitando.** O `useAtalho` ignorava qualquer tecla com Ctrl e
não disparava em campo de texto — certo para letra solta, errado para Ctrl+K, que tem de abrir de
qualquer lugar. `mod+k` é Ctrl+K no Windows e ⌘K no Mac. A paleta lista só o que a pessoa
enxerga: destinos pela navegação já filtrada da casca, eventos pela API, que o RLS já recorta
para o membro restrito (1.45). Usa a MESMA chave de cache da tela de Eventos.

**6. Virtualização foi recusada.** Pede biblioteca, quebra o `sticky` do cabeçalho e o Ctrl+F do
navegador (ele não acha o que não está no DOM), e o volume real não pede — uma produtora grande
tem ~300 festas. O que pesa é o desenho, então: `content-visibility: auto` nos cartazes e nas
listas empilhadas (o navegador pula o que está fora da tela) e as tabelas desenham em lotes de
120 com "Mostrar mais" (`ui/mais-linhas.tsx`). Somas e contagens continuam sobre a lista inteira.
Provado com 137 eventos.

**7. Densidade é da pessoa, não da organização.** Gosto de olho: na mesma produtora há quem
queira respiro e quem queira 60 custos na tela. Só o respiro das células editáveis diminui
(~44px → ~34px); texto, alvo de foco e colunas ficam.

**8. Comparativo: um interruptor, não um seletor de colunas.** Escolher coluna a coluna dá
combinações demais para testar. "Todas as colunas" devolve margem, pagantes e ticket e deixa a
tabela rolar de lado. A primeira versão errou: o interruptor aparecia também abaixo de 56rem,
onde a tela é a LISTA empilhada e ele não fazia nada. Agora só aparece entre 56 e 64rem.

**9. Landing animando na rolagem, com uma briga de especificidade.** `animation-timeline:
view()` faz as barras crescerem quando a pessoa chega na dobra — CSS puro, e a landing não tem
JavaScript de cliente. O atalho `animation` da utilidade do Tailwind zera `animation-timeline`,
então a regra mora fora de camada e com a classe dobrada. Onde o navegador não suporta, fica o
de antes: anima uma vez no carregamento.

**10. Não havia CI.** Este arquivo e o CLAUDE.md diziam que o teste de isolamento era
"bloqueante no CI", e não existia `.github/workflows`. Agora existe (`verificar.yml`):
migrations, `verificar`, build, seed e a auditoria de layout em sete larguras.

**11. A auditoria esbarrou no limite de login.** O script entrava de novo a cada largura, e na
sexta o Better Auth recusou por excesso de tentativas. Agora faz as telas públicas em todas as
larguras, entra uma vez e percorre o app. O CI faria o mesmo erro.

**12. Testar "toque" pede emulação de toque.** `Emulation.setEmulatedMedia` com `hover: none`
não muda o que a página vê; o teste dizia que as ações de linha estavam invisíveis no tablet. Com
`setTouchEmulationEnabled` e metrics `mobile: true`, `matchMedia('(hover: none)')` é verdadeiro e
a regra de globals.css acende as ações. Era o teste, não o código.

---

### 1.49 A revisão de fluxos e LGPD: três armadilhas que o código escondia

Da revisão de 2026-11-19 (`docs/REVISAO-DE-FLUXOS-E-LGPD.md`) e dos primeiros itens resolvidos.

**1. Chave estrangeira não sabe de quem é a linha.** `custo_evento.pessoa_id` aceitava o id de
uma pessoa de OUTRA produtora: a chave simples só confere que a linha existe, e o RLS valida o
`organizacao_id` da linha GRAVADA, não o da CITADA — a checagem de chave estrangeira ignora RLS.
Não vazava leitura (o id é UUID aleatório e a leitura com RLS volta vazia), mas criava um efeito
pior: a produtora dona da pessoa não conseguiria mais excluí-la. A correção são chaves compostas
`(coluna, organizacao_id)` em toda referência entre tabelas de dados, ao lado das simples, em
`constraints.sql` — o mesmo desenho que `acesso_a_evento` já usava. Duas sutilezas:

- `on delete set null (pessoa_id)` com a LISTA de colunas (Postgres 15+). Sem a lista, a cascata
  tentaria anular o `organizacao_id` também, que é `not null`, e excluir pessoa quebraria.
- Ordem no arquivo: o bloco de `acesso_a_evento` derruba e refaz o UNIQUE `(id, organizacao_id)`
  do evento a cada `db:migrate`, e as chaves novas dependem dele. As remoções delas moram ANTES
  daquele bloco; no fim do arquivo, a primeira execução passava e a segunda falhava.

O teste prova a chave e não outra coisa: com a constraint removida à mão, o caso "custo da B não
aponta para pessoa da A" falha; restaurada, passa.

**2. O "sair da organização" do Better Auth não passa pelos ganchos.** `organization.leave` apaga
o vínculo direto no adapter, sem `afterRemoveMember` — a restrição de acesso por evento ficaria
para trás (e voltaria se a pessoa fosse convidada de novo) e o registro da equipe não saberia da
saída. Além disso, ele pede o `organizationId` no corpo. Por isso a saída é uma rota nossa
(`lib/sair-da-organizacao.ts`): tenant da sessão, `leaveOrganization` no servidor, e as mesmas
duas limpezas da remoção feita pelo dono.

**3. O limite de tentativas não tem código.** O Better Auth responde 429 só com uma mensagem em
inglês, sem `code`. `mensagemDeAuth(error.code, ...)` caía no padrão — "não consegui entrar;
tente de novo", exatamente o que a pessoa não devia fazer. A função passou a receber o erro
inteiro e olha o `status`. Do mesmo grupo: a tela dizia "reenviamos o link" para quem não tinha
confirmado o e-mail, e o `sendOnSignIn` estava desligado — nada era reenviado.

### 1.50 Rodada de LGPD e conta: o que não era óbvio

Da rodada de 2026-11-19 que fechou a seção 2.1 do roadmap e a maior parte da 2.2.

**1. "Excluir pessoa" quase nunca é um DELETE.** Pessoa com custo vinculado é ANONIMIZADA
(`dadosAnonimizados()`, um UPDATE), para o custo antigo continuar tendo a quem apontar — e esse é
o caso comum, porque quase toda pessoa cadastrada já entrou numa festa. Um gatilho só de DELETE
deixava a ficha inteira no registro de atividade exatamente no caminho que mais acontece. Por
isso há dois gatilhos (`zz_anonimizar` no DELETE, `zz_anonimizar_remocao` no UPDATE que entra no
estado anonimizado), e o estado se reconhece pelo nome fixo com a linha inativa. O teste de
integração chama a função do domínio: mudar o nome fixo lá quebra o teste.

**2. Ordem de gatilho é alfabética.** Gatilhos do mesmo momento (AFTER, por linha) disparam pela
ordem do NOME. A anonimização precisa rodar depois de `auditar`, senão a linha "excluiu" que o
`auditar` acabou de escrever sai com o dado. Daí o prefixo `zz_`.

**3. "Só se acrescenta" com uma exceção que não abre nada.** A anonimização precisa reescrever
linhas de uma tabela sem UPDATE para a aplicação. Saída: função `security definer` (roda como o
dono) e uma policy de UPDATE que só vale com `app.anonimizando = 'sim'`, que só a função liga, e
local à transação. O papel da aplicação continua sem o PRIVILÉGIO de UPDATE (`migrar.ts`), então
a policy sozinha não lhe dá nada — e o teste "o papel da aplicação não reescreve o registro"
continua passando.

**4. O endpoint do Better Auth é público, então a regra mora no gancho.** Ligar `deleteUser`
expõe `/api/auth/delete-user` ao navegador. A regra "dono único com equipe não exclui a conta"
numa rota nossa seria contornável chamando o endpoint direto; no `beforeDelete` ela vale por
qualquer caminho, e roda depois da senha conferida. O mesmo raciocínio que levou a saída da
organização para uma rota nossa (1.49), ao contrário: lá o endpoint pulava os ganchos, aqui o
gancho é o único lugar que todo caminho atravessa.

**5. A troca de e-mail reusa o e-mail de "confirme sua conta".** Depois da aprovação no endereço
atual, o Better Auth chama a MESMA `sendVerificationEmail`, com o endereço novo no usuário. Sem
distinguir, quem já tem conta recebia "falta um clique para sua conta ficar pronta". A distinção:
o e-mail do banco ainda é o antigo; se difere do que chegou, é troca.

**6. Registro de acesso sem chave estrangeira, de propósito.** O Marco Civil manda guardar o
acesso por seis meses — inclusive de quem excluiu a conta. Com `references user on delete
cascade`, excluir a conta apagaria a prova que a lei manda guardar. Por isso `usuario_id` solto e
o e-mail da hora. A limpeza aos seis meses roda no próprio login, como a das sessões expiradas:
vale igual na Vercel e na VPS, sem cron.

### 1.51 A função "não cortável" estava quebrada, e o livro de pagamentos

Da rodada de 2026-11-22 (`JORNADAS-DE-PRODUTOR.md`).

**1. Duplicar evento falhava sempre, e nada avisou.** `copiarReceitas` citava `eh_bilheteria`, que
saiu na migration 0004, e `copiarCampanha` somava um parâmetro sem tipo a uma data. O typecheck não
enxerga coluna dentro de `sql\`...\``, e nenhum teste passava pela cópia. **SQL escrito à mão
precisa de um teste que o execute contra o banco**, mesmo que só para provar que a consulta existe.

**2. O livro não substituiu as colunas: elas viraram resumo.** Tirar `valor_pago_centavos` de
`custo_evento` mexeria nas seis somas de 1.30. O gatilho `resumir_pagamentos` mantém a coluna na
mesma transação, e nenhuma leitura mudou. Nunca escreva nela: quem escreve é o livro.

**3. A situação não é derivada da soma.** O plano era derivar "pago" do total, mas o devido de um
custo percentual depende da receita, e um aumento de aluguel reabriria meses já pagos. Por isso a
marca `quita` no lançamento que encerrou a conta.

**4. Vigência não é cobrança.** Um aluguel de 2025 cadastrado hoje vale na apuração desde 2025, mas
cobrar pela vigência abriria a fila com vinte meses "vencidos" que já foram pagos na vida real. Daí
`pagar_desde`.

**5. Vender não é receber.** Deixar "Recebido" vazio até o repasse cair faria a festa parecer
prejuízo por 30 dias. O valor da festa continua em `valor_realizado_centavos`, e as datas respondem
só se o dinheiro já está na conta.


---


## Parte 2 — Pela frente

### 2.20 A landing page: o que ficou para o dono do produto decidir

A landing (`app/page.tsx`, `components/site/`) entrou a pedido do dono do produto, apesar de
estar na lista "fora do escopo" da seção 2 da especificação. Três pontos dependem dele:

- **"O que acontece quando a beta acabar?"** O desenho deixou a resposta em branco. A pergunta
  está no código com `resposta: null` e NÃO aparece na página: resposta inventada em página
  pública vira promessa comercial.
- **"Dá para trazer o que está na minha planilha?"** Também veio em branco. A resposta publicada
  é a que o 2.11 sustenta: não há importador; o caminho é lançar a festa mais antiga e duplicar.
- **Promessas que o sistema cumpre só em parte.** A página fala em "comprovante" e em "foto" no
  cartaz. A foto está ligada desde 2026-11-13 (1.46). O comprovante continua pré-estrutura
  (1.38): o seletor existe, o arquivo não é guardado. Ou se liga o comprovante antes de divulgar
  a página, ou se ajusta o texto.

O preço (R$ 120/mês na beta) é texto: não há cobrança no sistema (2.10).

### 2.19 O que está aberto agora, e por que cada um ficou de fora

Estado no fim da rodada de pedidos do dono do produto. Nenhum destes é esquecimento; os três
primeiros têm motivo técnico, o quarto é decisão dele.

**a) Pagamento PARCIAL — RESOLVIDO pelo design system (ver 1.38).** O caminho foi o descrito
aqui, menos o terceiro status: `valor_pago_centavos` e "em aberto" como devido − pago. O status
"parcial" é derivado, o que evitou mexer no enum e em todo `where` que o lê.

**b) Modal para adicionar custo: adiado pelo dono do produto.** A recomendação registrada é
modal COM `Enter` salvando e abrindo outro em branco — modal é melhor para o primeiro custo
(ensina as propriedades) e pior para o décimo (quebra o ritmo de planilha). Como a maioria dos
eventos nasce de duplicação, adicionar custo é ocasional, o que pesa a favor do modal.

**c) Descrição longa é truncada na grade de custos.** Medido: falta ~65px para
"impulsionamento e panfletagem" caber em `w-40`. Foi decisão consciente — alargar a coluna
empurra o `min-width` e traz de volta a rolagem horizontal que a densidade (1.25) resolveu.
Truncar texto livre em grade densa é comportamento de planilha, e a célula é editável: focar
revela o texto. **Não confunda com o caso do botão (1.35)**: dado truncado ainda se alcança,
controle fora da tela não.

**d) O que já estava aberto e continua:** teste de integração do fluxo de convite (2.18),
cronograma sem versão de celular (2.18), Sentry sem DSN (2.12),
e as pendências operacionais do dono do produto — domínio, remetente verificado no Resend,
Vercel, Neon, texto de termos e privacidade, backup (2.9) e migração dos dados que o cliente já
tem (2.11).

---

### 2.1 A grade em duas interfaces — RESOLVIDA (ver 1.15)

A seção 9 pede grade densa no desktop **e** lista de cards no celular: "São duas interfaces
para o mesmo dado; orçar tempo para isso." Hoje existe só a de desktop, com rolagem horizontal.

Cards no celular não são a mesma tabela empilhada. Precisam decidir o que mostrar, o que
esconder atrás de um toque, como editar valor sem teclado de desktop, e como marcar pago com o
polegar. **Orce de dois a três dias, não meio.** É provavelmente o item mais subestimado do
cronograma inteiro.

### 2.2 Reordenar por arrastar não funciona em toque — RESOLVIDO com setas ↑↓ (ver 1.15)

A reordenação usa HTML5 drag and drop, que **não existe em touch**. No celular, hoje, não dá
para reordenar. Opções: setas de mover para cima/baixo (mais simples, acessível por teclado de
graça, e provavelmente suficiente), ou pointer events à mão. Biblioteca de drag and drop não
está vetada pela especificação, mas resolve pouco perto do peso que adiciona.

### 2.3 Ponto de equilíbrio: feito, com duas decisões de produto embutidas

O simulador está pronto e recalcula no cliente a cada tecla, usando a mesma função pura do
servidor. Duas escolhas que valem revisão do dono do produto:

- A conta usa o **custo fixo orçado**, não o realizado. Faz sentido para planejar o evento que
  ainda vai acontecer, que é o uso principal; num evento já realizado, o número responde
  "quantos pagantes teriam sido necessários pelo orçamento", não pelo gasto real.
- O ticket médio inicial vem do último evento apurado. Sem histórico, cai na bilheteria prevista
  dividida pela capacidade. Sem nem isso, assume R$ 50 — chute declarado, que o usuário
  sobrescreve na primeira tecla.

Um detalhe que a matemática expõe e que surpreende: no seed, o evento futuro precisa de apenas
**9 pagantes** para zerar, porque bar, camarote e patrocínio previstos (R$ 15.004) quase cobrem
sozinhos o custo fixo (R$ 15.400). O simulador está certo; é o orçamento que é confortável. Vale
lembrar disso ao interpretar números baixos na tela.

### 2.4 Exportação CSV e o Excel brasileiro

Geração no servidor, download direto, nada de PDF. Dois detalhes que sempre mordem:

- O Excel em português espera **ponto e vírgula** como separador, não vírgula.
- Sem **BOM UTF-8**, todo acento vira caractere quebrado ao abrir com duplo clique.

Decida também se o valor sai como `1234.56` (para reimportar) ou `1.234,56` (para ler). São
públicos diferentes; a portabilidade da LGPD pede o primeiro.

### 2.5 Cronograma: calendário à mão, sem biblioteca

A especificação veta FullCalendar e similares. Uma grade de sete colunas a partir do domingo é
tranquila — `lib/dates.ts` já tem `inicioDaSemana`, `somarDias` e `diaDaSemana` testados.

O que dá trabalho de verdade é o resto: chip de post no dia, formulário ao clicar, e o
deslocamento proporcional das datas dos posts ao duplicar o evento. A validação de "post dentro
da janela da campanha" está no schema como regra a implementar no service — no banco exigiria
trigger, o que não compensa no MVP.

### 2.6 Convite de membros: os dois lados do fluxo

O envio está configurado (`sendInvitationEmail` em `lib/auth.ts`, com a URL `/convite/<id>`).
Falta a página que aceita, e ela tem três estados que precisam de texto próprio: convite
válido, convite expirado, e convite para um e-mail diferente do usuário logado. O terceiro é o
que mais aparece na prática e o que mais gera suporte.

### 2.7 Fuso: o Brasil não tem horário de verão *hoje*

`lib/dates.ts` foi escrito para offset variável, e os testes cobrem um fuso com horário de
verão (Lisboa) exatamente para provar isso. O custo foi zero e a alternativa seria uma
bomba-relógio se a lei mudar — o que já mudou uma vez.

Ponto de atenção: `perfil_organizacao.timezone` existe e é lido, mas ainda não há tela para
editar. Uma produtora em Manaus (UTC-4) vai apurar o mês errado até isso existir.

### 2.8 LGPD: o código está pronto, o texto não

Implementado: aceite com data e versão carimbados pelo **servidor** no cadastro; exclusão de
pessoa que apaga de verdade quando não há vínculo e **anonimiza de forma irreversível** quando
há; só os cinco campos permitidos (nome, telefone, e-mail, Instagram, Pix).

**Bloqueio real:** as páginas `/termos` e `/privacidade` estão publicadas com um aviso explícito
de "texto pendente". Nenhum usuário real pode entrar antes do texto definitivo. Isto é a
pendência nº 3 da seção 13 e não é detalhe jurídico — o sistema guarda dado pessoal de
terceiros que nunca aceitaram nada.

### 2.9 Backup e recuperação não existem

O plano gratuito do Neon tem retenção curta de histórico. Um produto financeiro precisa
responder "o que fazer se o cliente apagar o ano inteiro por engano". Hoje a resposta é
nenhuma. Um `pg_dump` diário para armazenamento externo, com restauração **testada de
verdade** ao menos uma vez, é barato e deveria entrar antes do primeiro cliente pagante.

### 2.10 Onboarding do primeiro cliente é manual, e isso é uma decisão

Cobrança de assinatura está fora do escopo: os primeiros clientes pagam por Pix e são ativados
à mão. Não há tela de admin para isso. Antes do terceiro cliente, escreva pelo menos um
procedimento passo a passo — "ativei na mão" sem registro vira dívida operacional rápido.

### 2.11 Migração dos dados que o cliente já tem

Ninguém troca de sistema deixando o histórico para trás, e o valor do produto (comparar evento
com evento) só aparece com histórico. O cliente vai chegar com planilhas.

Não há importador, e provavelmente não deve haver no MVP — planilha de produtora de evento não
tem formato. Mas **alguém vai digitar**, e o roteiro é: cadastrar categorias e pessoas, criar o
evento mais antigo à mão, e daí em diante duplicar. Vale medir quanto tempo isso leva com um
cliente real antes de prometer prazo para o próximo.

### 2.12 Sentry ainda não está ligado de fato

`next.config.ts` só embrulha o build quando há `SENTRY_DSN`, então o build local e o CI não
dependem da conta. Faltam `instrumentation.ts` e `instrumentation-client.ts`. Sem isso, erro em
produção só aparece quando o cliente liga — e num produto usado às quatro da manhã, ele não
liga: ele volta para a planilha.

### 2.13 Um desenvolvedor, oito semanas

O maior risco nunca foi técnico. **As dez fases estão entregues.** A fase 10 era a suspeita de
estourar — exportação, convite, polimento e acessibilidade não têm nada em comum além do nome —
e foi de fato a que produziu mais descobertas: 1.12, 1.13 e 1.14 saíram todas dela.

O risco agora mudou de lugar: não é mais "dá tempo de construir", é **"o que quebra com cliente
de verdade"**. Backup (2.9), Sentry (2.12) e migração dos dados que o cliente já tem (2.11)
passaram a ser os itens caros, e nenhum deles é código de funcionalidade.

A ordem de corte da especificação era cronograma, apuração mensal, comparativo. O comparativo
saiu do fim da fila porque custou pouco: ele não tem cálculo próprio nem consulta própria — é
apresentação de dados que a lista de eventos já carregava. **Duplicar evento não é cortável** —
e já está pronto e testado de ponta a ponta.

### 2.14 Comparativo entre eventos: o que ficou decidido por mim, e precisa de confirmação

A tela está pronta e usa só funções puras já existentes — nenhum cálculo novo entrou no
sistema. Mas quatro decisões foram tomadas por falta de instrução na especificação, e **todas
mudam o número que o usuário lê**:

**a) Qual cenário cada linha mostra.** Um evento confirmado ainda não tem realizado. Adotei a
mesma convenção do Início e da lista: vale o realizado onde houve apuração, o orçado no resto,
com um "orçado" discreto ao lado do número. A consequência é que o **total mistura orçamento e
realizado**. A alternativa é um seletor explícito orçado / realizado, que dobra a leitura da
tela mas nunca soma peras com maçãs. *Dúvida para o dono do produto: o comparativo é para
decidir qual festa repetir — nesse caso talvez só realizado devesse entrar.*

**b) O total é soma, não média.** A margem do rodapé sai de `Σ resultado / Σ receita líquida`
e o ticket de `Σ bilheteria / Σ pagantes`. Média das margens daria outro número e o rodapé
discordaria das linhas acima. Isso exigiu expor `receitaBilheteriaRealizadaCentavos` em
`EventoNaLista` — o campo já era calculado dentro do service para o ticket, só não saía. Sem
ele, a única forma de obter a bilheteria seria `ticket × pagantes`, que reintroduz exatamente
o erro de arredondamento de 1.3.

**c) Período padrão de seis meses.** Escolha arbitrária. Casa que faz festa semanal tem ~26
eventos em seis meses, o que já passa do limite de barras do gráfico. *Pode ser que o padrão
certo seja três meses, ou "os últimos N eventos" em vez de janela de tempo.*

**d) Rótulo do eixo é data, não nome.** Toda edição se chama "Sexta Baile · edição N", então
abreviar o nome produzia quatro rótulos escritos "Sexta". Dia/mês distingue e cabe. Funciona
para este cliente; para uma produtora com nomes variados, o nome seria mais informativo.

**Gargalo real:** acima de ~14 eventos o gráfico deixa de comparar e vira textura — hoje ele
corta nos 14 primeiros da ordenação e avisa na legenda. Com festa semanal isso acontece em
quatro meses de uso. Uma casa com dois anos de histórico vai querer agrupar por mês ou por
nome de festa, não ver 100 barras. **A fase 8 (apuração mensal) provavelmente resolve metade
disso;** a outra metade é "comparar séries", que não está na especificação.

### 2.15 O comparativo não está na navegação do celular

A barra inferior tem três destinos (Início, Eventos, Cadastros) porque é onde o polegar
alcança, e um quarto item apertaria os outros. Hoje o comparativo no celular só é alcançável
pelo botão "Comparar" no cabeçalho de Eventos. Aceitável para uma tela de análise, que é de
mesa — mas é uma aposta sobre o comportamento do usuário, não um fato observado.

### 2.16 O que a propagação do desenho deixou aberto

O redesenho chegou a todas as telas, mas três coisas passaram sem decisão do dono do produto:

**a) Campo de dinheiro não mostra separador de milhar enquanto é editável.** `textoDeCentavos`
devolve `15004,00` e não `15.004,00`, de propósito: agrupar milhar enquanto se digita briga com
o cursor e com a seleção. A consequência é que o mesmo número aparece agrupado quando é leitura
e sem agrupar quando é campo — visível lado a lado no simulador de ponto de equilíbrio. *Dá para
formatar ao perder o foco e desagrupar ao ganhar; é meia hora de trabalho e um risco pequeno de
regressão no parser. Não fiz porque ninguém reclamou ainda.*

**b) ~~A grade segue sem versão em cards~~ — RESOLVIDO, ver 1.15 e 2.1.** Custos e receitas têm
cartão empilhado abaixo de `md`, reusando as mesmas células e o mesmo hook da tabela. No
desktop a grade rola de lado quando a janela é estreita, e isso é por desenho: com
`table-layout: fixed` (1.25) a coluna tem largura declarada e o excedente vira rolagem em vez
de esmagar coluna. O que ainda não tem versão de celular é o **cronograma** (ver 2.18).

**c) Caixa de frase virou regra de domínio, não de componente.** `ROTULO_STATUS`,
`ROTULO_TIPO_VALOR`, `ROTULO_STATUS_PAGAMENTO`, `ROTULO_TIPO` e `ROTULO_PAPEL` agora guardam o
texto já capitalizado. É o lugar certo — o rótulo é do domínio, não da tela — mas significa que
**um teste de domínio pode quebrar por decisão de design**, e um quebrou (`rotularTipos`
esperava `'DJ · fornecedor'`). Se algum dia esses rótulos precisarem de mais de uma forma
(título vs. meio de frase), a saída é guardar a chave e traduzir na borda, não duas constantes.

### 2.17 Fases 8, 9 e 10: o que ficou decidido sem o dono do produto

**a) Custo recorrente entra pelo valor CHEIO no mês em que a vigência encosta.** Um aluguel
contratado dia 20 de março conta inteiro em março. O rateio por dia foi considerado e
descartado: o boleto não vem proporcional, e um relatório mostrando 11/31 do aluguel
discordaria do extrato. *Se algum cliente contratar serviço faturado por dia, isto precisa
mudar — e a mudança é de uma linha em `vigenteNoMes`, que é pura e tem teste.*

**b) Excluir custo recorrente apaga o custo de TODOS os meses, inclusive os fechados.** A tela
avisa no menu e oferece a alternativa (preencher o fim da vigência), mas não impede. Diferente
de categoria, que vira inativa: custo recorrente não classifica histórico, é recalculado a cada
apuração. *Vale confirmar se mês já conferido deveria ficar imutável.*

**c) A campanha nasce sugerindo duas semanas antes da festa até o dia dela.** Chute informado,
não dado: é o ritmo mais comum de casa noturna. O campo continua editável.

**d) O CSV sai legível, não reimportável.** `1.234,56` com vírgula decimal e ponto de milhar,
datas em `dd/mm/aaaa`, separador `;` e BOM — tudo para o Excel pt-BR abrir no duplo clique com
as células somando. Quem exporta daqui vai conferir com o extrato, não alimentar outro sistema.
**A exportação de portabilidade da LGPD, quando existir, é outra saída** e deve usar
`1234.56` e ISO, como o DESAFIOS 2.4 previu.

**e) Post fora da janela da campanha é recusado, não aceito em silêncio.** Salvar um post que
some da grade faria o usuário concluir que o sistema perdeu o dado. A mensagem manda ajustar a
janela primeiro.

### 2.18 O que a fase 10 NÃO cobriu, apesar de estar no nome dela

- **Não há teste de integração do fluxo de convite.** Ele foi verificado à mão, ponta a ponta,
  incluindo os quatro estados da tela de aceite. É o fluxo com mais partes móveis do sistema
  (token, e-mail, sessão, vínculo) e o único sem rede de proteção automatizada.
- **Trocar de organização não tem tela.** Quem pertence a duas entra sempre na primeira.
- **A auditoria de acessibilidade é própria e básica**: nome acessível, rótulo de campo, `alt`,
  `h1`, `main`. Ela não mede contraste, ordem de foco nem `aria-live`. Passar nela não é passar
  no WCAG — é ter eliminado a classe de erro mais comum.
- **Alvo de toque resolvido só em parte.** A auditoria a 390px achou 27 controles com menos de
  32px de altura em Categorias — o botão de excluir media **21x20px**, que no polegar é sorte, e
  errar apaga a linha errada. Aumentar o botão mataria a densidade que torna a grade útil no
  desktop, então a saída foi `.alvo-de-toque`: um pseudo-elemento que estende a região clicável
  para 44px sem ocupar espaço, desligado em `pointer: fine`. Campos de edição inline foram de 30
  para 38px no celular. **Medido dos dois lados** — no celular o toque 14px fora do centro pega;
  no desktop, não pega e a densidade fica intacta. O que ficou de fora: os alvos pequenos dentro
  das grades de custo/receita, que serão refeitos junto com a versão em cards.
- **O cronograma continua sem versão de celular própria**: a grade de sete colunas encolhe mas
  fica apertada. As grades de custo/receita já têm cartões (1.15); o cronograma não — é uma grade
  de calendário, não de linhas, e o cartão empilhado não serve. Fica como a última dívida de
  responsividade.

---

## Pendências de decisão (seção 13 da especificação)

| Pendência | Situação | Bloqueia |
|---|---|---|
| Nome definitivo e identidade visual | `Camarim` isolado em texto de interface, `package.json` e `<title>`; trocar segue sendo find and replace. A tipografia (Archivo) e a paleta já são decisão tomada — ver CLAUDE.md 8 | nada agora |
| Domínio, remetente verificado na Resend, contas Vercel e Neon | não configurados; sem `RESEND_API_KEY` o e-mail cai no console e o fluxo funciona | deploy |
| Texto de política de privacidade e termos de uso | páginas publicadas com aviso de pendência | **primeiro usuário real** |
| Preço e planos | fora do escopo técnico | primeiros clientes pagantes |
