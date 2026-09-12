# CLAUDE.md

Contexto operacional para agentes trabalhando neste repositório.

A especificação funcional completa está em `camarim-especificacao-mvp.md`, na raiz. **Ela é a
fonte da verdade sobre O QUE construir.** Este arquivo cobre COMO o projeto está construído,
o que já foi decidido, e as armadilhas que já custaram tempo aqui.

Leia `DESAFIOS.md` antes de mexer em banco, autenticação, dinheiro ou fuso horário.

---

## 1. O produto em três frases

SaaS multi-tenant de gestão financeira de eventos noturnos, por assinatura. O valor central é
**não digitar duas vezes**: cadastros globais são reusados e um evento novo nasce da cópia do
anterior. O segundo valor é **histórico comparável**: orçado contra realizado, evento contra
evento.

`Camarim` é **codinome**. Aparece só em texto de interface, no `package.json` e no
`<title>`. Nunca em nome de tabela, coluna, módulo ou variável — a troca precisa continuar
sendo um find and replace indolor.

**Não é** bilheteria, não é sistema contábil, não é ferramenta de publicação em rede social.

---

## 2. Comandos

```bash
npm run dev              # desenvolvimento
npm run build            # build de produção
npm run start            # serve o build — julgue FLUIDEZ aqui, nunca no dev (ver seção 7)
npm run verificar        # typecheck + lint + testes + isolamento de tenant  <- rode antes de entregar

npm run docker:up        # sobe o Postgres local (porta 5433)
npm run db:migrate       # migrations + RLS + constraints + papel de aplicação
npm run db:seed          # organização de exemplo: 5 festas, 14 eventos, 127 custos
npm run db:reset         # DERRUBA o schema public (só banco local) e o schema drizzle
npm run db:generate      # gera migration a partir do schema Drizzle

npm run test             # testes unitários (funções puras)
npm run test:integracao  # isolamento de tenant, exige banco de verdade
```

**Nunca rode `build` com o `dev` vivo.** Os dois escrevem na mesma `.next`. No Windows o
sintoma é falha do build por arquivo travado (`EPERM` em `.next\trace`) — e, pior, o dev
sobrevive com o cache corrompido e passa a servir `Cannot find module
'./vendor-chunks/....js'` em rotas que funcionavam. Parar o dev, apagar `.next` e subir de
novo resolve; não é bug do código e nenhuma mudança de código evita isso.

**Login do seed:** `demo@camarim.local` / `camarim123`

Ordem para subir do zero:
```bash
npm install && npm run docker:up && npm run db:migrate && npm run db:seed && npm run dev
```

---

## 3. Regras que não se negociam

Estas cinco vêm da seção 4 da especificação e **são verificadas pelo ESLint**
(`eslint-plugin-boundaries`, configurado em `eslint.config.mjs`). Se você acha que precisa
violar uma, o desenho está errado — não a regra.

1. **Componente e rota nunca importam repository.** Só service.
2. **Um módulo nunca importa o repository de outro módulo.** Chama o service do outro.
3. **Todo repository recebe `organizacaoId` como primeiro argumento**, obrigatório e tipado.
   Não existe função de repository sem ele.
4. **`organizacaoId` vem SEMPRE da sessão no servidor** (`lib/tenant.ts`). Nunca do corpo da
   requisição, nunca de query string, nunca de campo escondido no formulário.
5. **`domain/` não importa nada de `db/`, de `next/` nem de biblioteca de I/O.**

Para conferir que o lint ainda está pegando de verdade: importe um repository de dentro de
`src/app` e rode `npm run lint`. Tem que falhar. Regra de fronteira que ninguém testa é
comentário caro.

### Mais três, do resto da especificação

6. **Dinheiro é inteiro em centavos, sempre.** Nunca float, nem temporariamente. Toda conta
   passa por `lib/money.ts`. Percentual é inteiro em pontos-base (bps): 10% = 1000.
7. **Nada de `new Date()` para lógica de fuso.** Tudo passa por `lib/dates.ts`.
8. **`revalidatePath` após edição de célula é proibido.** A grade é cache do TanStack Query
   atualizado linha a linha.

---

## 4. Arquitetura

Repositório único, uma aplicação, um deploy. **Não é monorepo.**

```
src/
  app/
    (auth)/            entrar, cadastrar, recuperar-senha, redefinir-senha, criar-organizacao
    (app)/             dashboard, eventos, eventos/[id], comparativo, cadastros/, configuracoes
    api/               route handlers; todos com `export const runtime = 'nodejs'`
  modules/<dominio>/
    domain/            funções puras: cálculo e validação. Sem I/O.
    service/           orquestra, abre transação, aplica autorização
    repository/        único lugar que importa Drizzle
    schema.ts          contratos Zod de entrada
    types.ts           o que sai do módulo
    wire.ts            (quando há Date) conversão para/de JSON
  db/
    schema/            schema Drizzle por domínio
    sql/               rls.sql e constraints.sql, aplicados por scripts/migrar.ts
    escopo.ts          comOrg() — o único caminho de um service até o banco
  components/
    ui/                primitivos próprios sobre Radix
    layout/ grades/ inicio/ eventos/ relatorios/ cadastros/ providers/
    grades/agrupar.ts  pasta por categoria, usada pelas grades e por contas a pagar
  lib/
    tenant.ts          getContextoOrg() — única forma de descobrir o tenant
    money.ts           aritmética em centavos
    dates.ts           fuso e virada de dia
    auth.ts            Better Auth (servidor) / auth-client.ts (navegador)
    api.ts http.ts     fronteira HTTP dos dois lados
    tema.ts            chave do tema — servidor E cliente leem, por isso não fica no provedor
```

### O fluxo de uma requisição

```
Route Handler / Server Component
  → service            começa por getContextoOrg() ou contextoComPermissao(acao)
    → comOrg(orgId)    abre transação e seta app.organizacao_id (RLS)
      → repository     recebe (organizacaoId, executor, ...), filtra por organizacao_id
```

### Uma refinação consciente da regra 2

`categorias/repository` conta linhas em `custo_evento` e `receita_evento` para saber se a
categoria pode ser excluída; `pessoas/repository` faz o mesmo em `custo_evento`; e
`locais/repository` conta em `evento`, pelo mesmo motivo. É **leitura de
contagem para integridade referencial**, nunca escrita, e nenhum repository de outro módulo é
importado — a regra 2, como escrita, continua valendo e o lint continua verde. A alternativa
(service chamando service) abriria ciclo de import entre custos e categorias. Detalhado em
`DESAFIOS.md`.

---

## 5. Multi-tenancy: as duas camadas

**Camada 1 — aplicação.** Todo repository filtra por `organizacao_id` explicitamente.

**Camada 2 — banco.** RLS ligado e **forçado** em toda tabela com coluna `organizacao_id`
(`src/db/sql/rls.sql` varre por convenção, não por lista). A policy compara com
`current_setting('app.organizacao_id')`, setada por `comOrg()` com `set_config(..., true)` —
**local à transação**, senão a variável vazaria para o próximo request pelo pool.

**Duas URLs de banco, e isto importa:**

| variável | papel | usada por |
|---|---|---|
| `DATABASE_URL` | papel de aplicação, sem `BYPASSRLS`, **não é dono das tabelas** | a aplicação |
| `DATABASE_URL_ADMIN` | dono das tabelas, faz DDL | `db:migrate`, `drizzle-kit` |

**Nunca coloque `DATABASE_URL_ADMIN` como `DATABASE_URL` na Vercel.** Superusuário e dono de
tabela ignoram RLS; se a aplicação conectar com um deles, as policies viram decoração. Isto
não é teórico — foi exatamente o que aconteceu na primeira tentativa aqui (ver `DESAFIOS.md`).

`npm run test:integracao` prova as duas camadas com banco de verdade e **é bloqueante no CI**.
Ele também falha se aparecer um repository novo sem cobertura.

---

## 6. Convenções

### Banco
- Tabela e coluna em **português, snake_case, tabela no singular**.
- `id` uuid com `gen_random_uuid()`. Toda tabela de dados tem `organizacao_id`, `criado_em`,
  `atualizado_em`; toda editável tem `criado_por` e `atualizado_por`.
- Dinheiro: `bigint`, sufixo `_centavos` obrigatório.
- Percentual: `numeric(5,2)` — chega como string ('10.00') e vira bps por `bpsDePercentual`.
- Datas com hora: `timestamptz` em UTC. Dia civil: `date`, string `'AAAA-MM-DD'`, nunca `Date`.
- No TypeScript as chaves são camelCase; `casing: 'snake_case'` faz o mapeamento.

### Código
- Português em nome de função, variável, tipo e mensagem de erro.
- Erros de negócio: `lib/erros.ts`. O service lança, a rota traduz para HTTP, a tela mostra
  `mensagem` direto ao usuário.
- Zod valida entrada de **service**, não só de formulário.
- Sem `any`, sem `@ts-ignore`. `strict` e `noUncheckedIndexedAccess` ligados.

### Texto de interface
Português do Brasil, tom direto, **caixa de frase** — primeira letra maiúscula em título, rótulo
e item de navegação ("Início", "Precisa de atenção", "A pagar em aberto"). Botão diz o que faz:
"Salvar evento",
não "Confirmar". Tela vazia é convite para agir, não aviso de ausência.

---

## 7. Desempenho percebido é requisito de primeira classe

O sistema anterior do cliente foi reprovado por mostrar spinner a cada clique.

**Regra de aceite:** depois do carregamento inicial de uma tela, a única coisa que pode exibir
indicador de carregamento é a primeira busca de um dado ainda não carregado. Spinner ao trocar
de aba, aplicar filtro, ordenar coluna, abrir modal ou editar célula é **bug**.

Como isso está implementado:

- Server Component carrega o dado inicial da rota **uma vez** e passa como `initialData` para
  o `useQuery` do cliente.
- Aba, filtro, ordenação e modal são **estado local**. Não viram URL, não viram navegação.
- `staleTime` de 60s (`lib/query.ts`). Voltar a uma tela já visitada é instantâneo.
- Toda mutação é otimista, com reversão e aviso claro em caso de falha.
- Mutação é granular: editar uma linha atualiza uma linha em cache.
- Telas que mexem no mesmo dado compartilham o hook de mutação (`components/grades/usar-custos.ts`),
  para marcar como pago em contas a pagar mover a linha na grade no mesmo quadro.
- Todo cálculo derivado (totais, margem, ponto de equilíbrio) roda no cliente, com as **mesmas
  funções puras** de `modules/relatorios/domain/calculos.ts` que o servidor usa.

### Onde medir — e o que os números dizem (medido em 2026-09-11)

| | `next dev` frio | `next dev` quente | `next start` |
|---|---|---|---|
| Rotas de página | 1.000–2.500 ms | 150–450 ms | **12–64 ms** |
| Rotas de API | 1.200–2.900 ms | 40–57 ms | **13–16 ms** |

**Julgue fluidez em produção, nunca em dev:** `npm run build && npm run start`. Os "segundos"
que se sente no `next dev` são compilação sob demanda — cada rota compila na primeira visita
e recompila quando outra rota compila — mais o React de desenvolvimento. Nada disso existe
para o usuário final.

O custo próprio da aplicação é **15–30 ms por rota, autenticação e banco incluídos**.
`getContextoOrg` faz 1–2 idas ao banco por request, deduplicadas por `cache()`; o
cookieCache de 5 min do Better Auth pula o banco na sessão quando ela está fresca. Não há
gordura a cortar aí — otimizar isso é trabalho sobre problema inexistente.

**Turbopack não ajuda aqui, e foi medido:** `next dev --turbopack` deu frio 0,8–2,3 s e
quente 235–435 ms — igual ou pior. Não troque o bundler esperando ganho. Ver DESAFIOS.md 1.19.

---

## 8. Direção visual — "Mesa de luz"

A referência não é "dashboard escuro": é a mesa de operação de uma casa noturna. Todos os
tokens estão em `src/app/globals.css`, cada um com o comentário que explica a decisão.

> **Estas regras substituem a seção 10 da especificação** naquilo que conflita. A seção 10 pedia
> texto todo em caixa baixa e vetava verde na interface; o dono do produto decidiu o contrário
> depois de ver o protótipo. O que vale é o que está aqui. O resto da seção 10 — densidade,
> tabular figures, nada de gradiente ou sombra genérica, movimento só depois de ação — continua
> valendo integralmente.

### As três regras de cor

1. **O acento verde (`--acento`) marca AÇÃO e ESTADO ATIVO.** Botão primário, item de
   navegação ativo, anel de foco, ponto de status `confirmado`, direção da variação. Fica abaixo
   de 10% da tela por construção.
2. **Verde em dinheiro SÓ onde ele é lucro:** resultado e margem, que são conclusão. Receita,
   custo, previsto e pago continuam neutros; negativo continua vermelho.

   A regra original proibia verde em qualquer cifra, e o motivo era bom: se todo positivo
   brilha, a margem negativa deixa de saltar — e ela é a informação mais importante da tela. O
   dono do produto pediu a convenção contábil (verde lucro, vermelho prejuízo) e ela entrou
   **com esse limite**, que é o que preserva o motivo: numa linha de sete cifras, uma fica
   verde.

   Na prática: `<Valor lucro />` é **opt-in**, nunca automático, e pinta com `--pronto` —
   nunca com o acento, que significa AÇÃO e faria número parecer clicável.
   *Variação percentual não é cifra:* `↑39% acima de agosto` é comparação e usa o acento.
3. **Roxo (`--serie-realizado`) existe para uma coisa só:** distinguir a série "realizado" da
   "orçado" na barra de confronto. Não use em mais nada.

Sinais de produção: `--atencao` âmbar (pendente), `--critico` vermelho (vencido, resultado
negativo), `--pronto` verde-azulado (liquidado: pago, conciliado — e lucro, pela regra 2).

### A quarta camada: cor de IDENTIDADE

Evento e categoria têm cor própria (`lib/cores.ts`), e ela não contradiz as três regras acima
porque responde a outra pergunta. Acento = o que fazer. Sinal = como está. **Identidade = quem
é.** Três vocabulários, três lugares:

- **Paleta FECHADA de oito cores**, nunca seletor livre — cor livre produz escolha sem contraste
  no escuro, invisível no claro, ou colidindo com o acento.
- **O banco guarda o SLUG** (`'indigo'`), nunca o hex: cada slug resolve para uma variável CSS
  que já tem versão clara e escura. Hex gravado só tem uma versão, e uma das duas fica ruim.
- **Sem escolha, a cor é DERIVADA do nome** — e o hash ignora dígitos de propósito, para que
  "Sexta Baile · edição 14" e "· edição 15" compartilhem a cor da SÉRIE. Qual edição é, a coluna
  de data responde.
- **Em lugar pequeno, com UMA exceção**: emblema com iniciais, ponto, régua fina — e a
  `faixa`, que tinge a linha inteira do cabeçalho de um grupo (custos e receitas) e as fichas
  de contas a pagar. A exceção existe porque cabeçalho de pasta com a mesma silhueta de uma
  linha de dado lia como dado. Sempre no tom suave de 14% de alfa, nunca a cor cheia, nunca
  botão. É o que impede a identidade de virar ruído e de roubar o significado do acento.

Peças: `EmblemaDeEvento`, `PontoDeCategoria`, `ReguaDeCor` (`ui/identidade.tsx`) e
`SeletorDeCor` (`ui/seletor-de-cor.tsx`).

`CLASSES_DA_COR` tem quatro variantes, e cada uma existe para um lugar:
`ponto` (lista densa), `emblema` (iniciais), `regua` (borda de linha) e o par
`faixa` + `texto` (etiqueta e cabeçalho de grupo). **`texto` nunca vai
sozinho sobre o fundo da aplicação** — várias das oito cores não têm contraste
suficiente como texto pequeno no quase-preto; ele existe para ir junto do fundo
de `faixa`.

**Onde a identidade classifica, e não identifica:** o tipo de pessoa (DJ,
promoter, fornecedor, equipe) usa cor FIXA por tipo, em `COR_DO_TIPO`
(`pessoas/schema.ts`) — não derivada por hash. Com cinco valores categóricos, a
memória visual funciona melhor com mapa estável do que com hash: DJ é sempre
violeta. O pedido original era chip VERDE; foi recusado porque verde é o acento e
acento significa AÇÃO — vinte chips verdes gastariam o orçamento de 10% de acento
da tela e fariam classificação parecer clicável.

**Onde se troca a cor:** no próprio formulário, colada ao campo que a origina. No evento, o
`SeletorDeCor` recebe `conteudo={<EmblemaDeEvento .../>}` e vira o bloco com as iniciais ao lado
do campo Nome — o gatilho mostra o MESMO desenho que vai aparecer na lista, mudando enquanto se
digita. Na categoria, é o ponto antes do nome. Campo "Cor" separado lá embaixo foi recusado:
obrigaria a olhar dois lugares para entender uma coisa só.

**Não há foto, e isso não é lacuna temporária.** Upload de arquivo está fora do escopo (seção 2
da especificação). As iniciais em bloco de cor são o tratamento pretendido: em 32px, logo vira
borrão e duas letras não.

### Contraste em tabela

Duas camadas, ambas discretas por medida:

- **Listra de linha** a 3% (grade densa) / 3,5% (tabela de leitura, linhas mais altas). Guia a
  horizontal numa linha de nove colunas sem virar padrão visual competindo com o número.
- **Poço na coluna de dinheiro** (`.coluna-valor`) a 4% — mais forte que a listra de propósito:
  a coluna é a informação, a linha é só o caminho até ela.

O hover vence as duas; uma linha destacada tem que ser inequívoca.

### Densidade: a grade abraça o conteúdo

`.grade-densa` usa **`table-layout: fixed`**, e isso não é detalhe de
implementação — é o que separa a grade de uma tabela de site. Com layout
automático e `w-full`, o navegador distribui a sobra entre TODAS as colunas, e
numa tela larga o valor fica longe do tipo: o olho atravessa vão vazio entre dois
dados da mesma linha. Com `fixed`, cada coluna fica com a largura declarada e a
sobra vai para a **única** coluna sem largura — a de ações, no fim.

Três regras ao mexer em coluna de grade:

1. **Largura declarada é lei.** Conteúdo maior é CORTADO, não alarga a coluna.
2. **Exatamente uma coluna sem largura.** Duas dividiriam a sobra entre si e o
   vão vazio voltaria pelo meio da tabela.
3. **Rótulo de controle compete com dado.** Botão dentro da grade empurra o `min-width` da
   tabela, e texto longo demais tira a ação da área visível — foi o que aconteceu com
   "Marcar como pago", que virou "Pagar" (DESAFIOS.md 1.35). Antes de escolher a palavra,
   meça quanto ela custa em coluna.
4. **Meça, não estime.** `scratchpad/medir-colunas.mjs` mede com canvas o texto
   real de cada célula e diz quantos pixels faltam. Estimar a olho errou três
   colunas seguidas aqui (DESAFIOS.md 1.25), e a medição tem duas armadilhas:
   `<select>` tem `textContent` com todas as opções concatenadas (vale só a
   selecionada, mais a seta), e campo de data guarda ISO mas pinta no formato
   local e reserva o ícone do calendário.

`w-full` numa CÉLULA é outra armadilha, e oposta: é `width: 100%`, então
aquela coluna exige tudo e as outras colapsam para o min-content — que numa grade
de campos editáveis é quase zero. A convenção `w-full` da tabela de leitura não
vale para grade editável.

### Pastas por categoria na grade de custos

Agrupado é o padrão — é como se lê um orçamento de festa ("quanto foi de atração?"). O
agrupamento **não reescreve `ordem` no banco**, só reordena a leitura; por isso, no modo
agrupado, arrastar sai de cena e a reordenação vira seta que move a linha DENTRO da categoria.
Arrastar entre grupos sugeriria que a categoria muda junto, o que não acontece. Quem precisa da
ordem manual livre tem o botão "Lista".

**Dentro da pasta, a coluna de categoria mostra a AÇÃO, não o valor.** O cabeçalho do grupo já
diz "Atração"; repetir "Atração" em cada linha abaixo dele é ruído puro — foi a primeira
reclamação do dono do produto ao ver as pastas. A célula fica `text-transparent` em repouso e
aparece no hover ou no foco, como o botão de excluir da linha, mostrando "Mover…". O cabeçalho
da coluna vira `sr-only` no modo agrupado: o leitor de tela continua sabendo o que a coluna faz,
o olho para de tropeçar nela. No modo "Lista" tudo volta ao normal, porque ali o valor é a única
pista da categoria.

### A marca do produto

Barra lateral e tela de entrada abrem com `Marca` (`components/layout/marca.tsx`): sinal +
logotipo. O nome vem de `NOME_DO_PRODUTO` (`lib/marca.ts`) — **um lugar só**, porque `Camarim`
é codinome e a troca tem que continuar sendo indolor (seção 1). A constante mora em `lib/`, e
não no componente, pelo mesmo motivo de `CHAVE_TEMA`: `app/layout.tsx` é Server Component e
precisa dela para o `<title>`.

- **O sinal é um espelho de camarim** — moldura fechada com três lâmpadas de cada lado. É
  provisório no desenho, não no lugar que ocupa. Duas versões foram descartadas por leitura
  errada em 24px: arco sobre uma linha de bancada virava **sino** (ícone de notificação, um
  alarme permanente no topo da barra), e moldura de pontas redondas com dois pontos soltos
  virava **cápsula de remédio**.
- **As lâmpadas são a única parte no acento**, e cabem na regra 1: acento = estado ativo, e
  lâmpada acesa é isso. São seis pontos de 2,5px.
- **Nenhuma fonte nova entrou.** O logotipo usa o eixo de largura do próprio Archivo em
  `wdth 125` com peso 700 — largura que nada mais no sistema usa (a cifra dominante para em
  112). Tratamento exclusivo, zero byte a mais, regra de uma família só intacta.
- **A marca do produto não compete com a da conta.** O produto é um glifo sem moldura; a
  organização mantém o quadrado com iniciais. Tratamentos diferentes porque os papéis são
  diferentes — "que sistema é este" contra "em que conta eu estou".

### Escala: a interface roda a 110%

`html { font-size: 110% }` (globals.css). Toda a escala do projeto é rem — `--text-*`, o
`--spacing` do Tailwind e as alturas de linha — então **um multiplicador na raiz move tudo
junto e preserva as proporções**. Reafinar token por token moveria só a tipografia e deixaria
a tela apertada.

Porcentagem, não px: 110% é relativo ao padrão do navegador, então quem aumentou a fonte por
necessidade tem o aumento multiplicado, não apagado.

O que não se move junto, de propósito:
- **Os breakpoints.** `rem` em media query resolve contra o tamanho inicial da fonte (16px),
  ignorando o override da raiz — regra do CSS. Por isso `md` continua em 768px e o
  `useEhCompacto()`, que compara px em JS, continua sincronizado. Se movessem, haveria faixa de
  viewport com o CSS dizendo celular e o JS dizendo desktop.
- **Raio, borda e o alvo de toque de 44px**: constantes físicas, não texto.
- **Largura da rota, não:** virou `max-w-rota` (token `--container-rota`, 93.75rem), que
  ACOMPANHA a raiz. Em px o conteúdo cresceria dentro de uma calha parada e caberia menos.

**Subir a escala revela tabela larga mal embrulhada.** O comparativo tinha nove colunas dentro
de um `overflow-hidden` (que existe pelo raio do painel): a nona era CORTADA, não rolada —
sumia sem deixar pista. Já era assim em desktop estreito; 110% só tornou visível a 1440. Toda
tabela larga mora no seu próprio `overflow-x: auto`. Captura de tela não distingue cortado de
rolável: meça `scrollWidth` contra `clientWidth` (ver "Onde medir", seção 7).

### Tipografia

**Archivo**, uma família só, via `next/font/google` com eixo de largura. A hierarquia sai de
peso e largura dentro da mesma família: a cifra dominante usa a classe `.cifra` (largura 112%,
peso 600, figuras tabulares).

A escala do Tailwind foi **redefinida** nos tokens, e o corpo da interface é `text-sm` (14px):
`text-2xs` 12, `text-xs` 13, `text-sm` 14, `text-base` 15, `text-md` 16, `text-lg` 19,
`text-xl` 22, `text-2xl` 28, `text-3xl` 40 — este último é a cifra dominante do Início.

### Caixa

**Caixa de frase em tudo** — título, rótulo, item de navegação, cabeçalho de seção.
"Início", "Eventos", "Precisa de atenção", "A pagar em aberto".

**Caixa alta só em rótulo estrutural pequeno**: grupo da barra lateral e cabeçalho de coluna de
tabela, com espacejamento aberto. Em nenhum outro lugar — e nunca sobre conteúdo.

### Forma e movimento

Raio pequeno: `--raio` 6px, `--raio-grande` 10px. Cartão só onde existe navegação de verdade —
moldura sem destino é decoração. No escuro, elevação é degrau de superfície mais borda; a
sombra é reforço, não o mecanismo.

Movimento só em `transform` e `opacity` — nunca `width`, `height` ou `box-shadow` em lista.
Durações: `--dur-1` 80ms (hover), `--dur-2` 140ms (camada flutuante), `--dur-3` 220ms (diálogo).
**Um único movimento automático por tela**; no Início é o preenchimento das barras. Nada de
entrada deslizante bloco a bloco.

### Atalhos de teclado

`useAtalho`, em `src/components/ui/atalho.tsx`, registra a tecla num contexto — então o painel
aberto com `?` é gerado a partir do que existe de verdade na tela, e não de uma lista escrita à
mão que envelhece. Atalho nunca dispara com o foco num campo de texto. A legenda aparece dentro
do botão, pela prop `tecla` do `Botao`.

Hoje: **N** criar evento, **I** início, **E** eventos, **C** comparativo, **?** lista de atalhos.

O provedor usa **dois contextos** — a função de registrar e a lista dos registrados. Num só, a
lista mudava o valor do contexto, o que re-disparava o efeito de registro de todo atalho, que
mudava a lista de novo: laço infinito em toda tela. Ver DESAFIOS.md 1.11 antes de "simplificar"
isso de volta para um contexto.

### Estado do redesign

**O redesenho está propagado em todas as telas.** Início foi o piloto; Eventos, Comparativo,
Evento (`[id]`), Cadastros, Configurações e as telas de autenticação vieram depois e
compartilham as mesmas peças.

O vocabulário comum, para uma tela nova nascer certa:

- Contêiner da rota: `mx-auto w-full max-w-rota` (token `--container-rota`, 93.75rem, que
  acompanha os 110% da raiz). Calha lateral `px-4 sm:px-6`.
- Tabela de leitura: cabeçalho em caixa alta curta (`text-2xs uppercase tracking-[0.11em]`),
  colunas de metadado em `w-px whitespace-nowrap`, só a coluna do nome em `w-full`, e lista
  empilhada abaixo de `md` — rolagem lateral esconde justamente a coluna de valor.
- Grade editável: a classe `.grade-densa` já põe o cabeçalho em caixa alta e o deixa
  `sticky`. **Não embrulhe a grade em `overflow-hidden`** — isso cria contexto de rolagem e
  mata o `sticky` do cabeçalho numa lista longa de custos.
- Agrupamento: `Painel` (de `ui/basicos`) já traz raio, borda e cabeçalho.
- Rótulo de domínio mora no módulo, em caixa de frase: `ROTULO_STATUS`, `ROTULO_TIPO_VALOR`,
  `ROTULO_STATUS_PAGAMENTO`, `ROTULO_TIPO`, `ROTULO_PAPEL`. Nunca escreva o rótulo na tela.

**Não existe mais nenhum `text-[Npx]` no projeto** — eram 195 antes do redesenho. Se você
precisar de um tamanho que a escala não tem, o certo é discutir a escala, não escapar dela.

### Gráfico

`components/ui/grafico-de-barras.tsx` é a única figura de barras do sistema — o Início e o
comparativo são adaptadores finos sobre ela. Base no zero (prejuízo desce), escala compartilhada
entre positivo e negativo, prejuízo em vermelho, acento só no destaque. Teto de largura por
barra e da figura inteira, senão poucas barras numa tela larga viram lajes. **Não instale
biblioteca de gráfico** para um segundo tipo de figura sem checar antes o que ela custa no
cliente.

### Como revisar uma tela

Captura de tela prova que o layout desenhou. **Não prova que a página não está em laço nem que
um script falhou** — foi assim que um laço infinito de renderização e um script de tema
quebrado sobreviveram em todas as telas por duas rodadas. Leia o console junto: via CDP,
`Runtime.consoleAPICalled`, `Log.entryAdded` e `Runtime.exceptionThrown`. Ver DESAFIOS.md 1.11.

---

## 9. Estado do projeto

> **O plano das fases é da especificação, seção 11 ("Ordem de construção").** Esta tabela não
> repete o plano: ela diz o que foi ENTREGUE, ONDE o código está e O QUE divergiu do plano. Para
> revisar uma fase, leia a linha dela na especificação e a linha correspondente aqui.

| Fase | Situação | Onde o código mora | Divergiu do plano? |
|---|---|---|---|
| 0 | **parcial** | `db/`, `lib/`, `eslint.config.mjs`, `instrumentation*.ts` | **Sim.** O plano inclui Neon, deploy na Vercel e Sentry ligado. Nada disso existe: o banco é Postgres local em Docker, não há deploy, e o Sentry é no-op sem DSN. O CÓDIGO da fase está pronto; a INFRAESTRUTURA não. Ver "Dívidas conhecidas" e DESAFIOS.md 2.12. |
| 1 | pronto | `modules/{pessoas,categorias,canais,locais}`, `components/cadastros/` | Ganhou um cadastro a mais que o plano: **locais** (migrations 0006 e 0007). |
| 2 | pronto | `modules/eventos`, `components/eventos/` | Ganhou editar evento (nome, cor, data, situação), que o plano não previa. |
| 3 | pronto | `components/grades/grade-de-custos.tsx` | Não. Grade de desktop e cartão de celular, como pedido. |
| 4 | pronto | `modules/receitas`, `modules/relatorios/domain/calculos.ts` | Não. Os cálculos são funções puras testadas, e rodam iguais no servidor e no cliente. |
| 5 | pronto | `components/eventos/{contas-a-pagar,ponto-de-equilibrio}.tsx` | Não. Duas decisões de produto ficaram embutidas: ver DESAFIOS.md 2.3. |
| 6 | pronto | `evento.service.duplicar`, `evento.repo.copiarCampanha` | Antecipado de propósito — é a feature não-cortável. |
| 7 | pronto | `app/(app)/dashboard`, `components/relatorios/` | Não. Decisões que precisam de confirmação: DESAFIOS.md 2.14. |
| 8 | pronto | `modules/recorrentes`, `components/mensal/` | Não. |
| 9 | pronto | `modules/cronograma`, `components/cronograma/` | Sem versão de celular própria (DESAFIOS.md 2.18). |
| 10 | **parcial** | `modules/relatorios/domain/csv.ts`, `modules/organizacao` | **Sim.** CSV e convite entregues; o convite é o único fluxo sem teste de integração, e a auditoria de acessibilidade é própria e básica. Detalhado em DESAFIOS.md 2.18. |

**A FUNCIONALIDADE das dez fases está entregue.** As duas marcadas "parcial" não têm código
faltando: a 0 depende de infraestrutura que o dono do produto precisa contratar (domínio, Neon,
Vercel, DSN do Sentry) e a 10 tem lacunas de verificação, não de recurso. Nenhuma outra fase
tem pendência.

Esta distinção existe porque "pronto" chapado nas onze linhas escondia justamente o que falta
para o sistema rodar fora desta máquina.

### Depois das dez fases

Pedidos do dono do produto, já entregues, que **não estão na especificação** — quem a ler
sozinha não vai encontrá-los:

| O quê | Onde mora |
|---|---|
| Cor de identidade de evento e categoria | `lib/cores.ts`, migration 0002 |
| Contato por canal (@ e telefone) | migration 0003 |
| Bilheteria como propriedade da CATEGORIA | migration 0004 |
| Vendas externas (comprador + anotação em `receita_evento`) | migration 0005 |
| **Locais como cadastro**, com endereço e capacidade | `modules/locais`, migrations 0006 e 0007 |
| Editar evento (nome, cor, data, situação) | `formulario-de-evento.tsx`, modo `editar` |
| Marcar como pago/recebido, em lote e linha a linha | grades de custos e receitas |
| Interface a 110%, pastas por categoria, faixa de cor | seção 8 |

**Fora de escopo por decisão, não por esquecimento:** pagamento PARCIAL (exige coluna
`valor_pago_centavos`, um terceiro status e redefinir "em aberto" — é feature, não ajuste) e
modal para adicionar custo (o dono do produto adiou).

### As abas do evento, e o que cada uma é

Custos · Vendas externas · Receitas · Contas a pagar · Cronograma · Ponto de equilíbrio.

**Vendas externas e Receitas leem o MESMO dado** (`receita_evento`) e usam a MESMA
chave de cache. A diferença é de FORMA: receitas é grade densa, boa para fechar número;
vendas é cartão com texto longo, para registrar camarote e pacote com nome do comprador e
anotação. Uma receita conta como venda externa quando tem `comprador` ou `observacoes` —
critério que se define sozinho, sem flag nova e sem adivinhar pelo nome da categoria.

**Antes de propor uma tabela `venda_externa`, leia DESAFIOS.md 1.30.** O custo dela não é
a tabela: é ter de somar o dinheiro dela em seis lugares (cartões, comparativo, Início,
CSV, ponto de equilíbrio, mensal). Esquecer um esconde dinheiro; somar em dois o duplica,
e ninguém desconfia de um número maior.

**Pasta por categoria** existe em custos e receitas (`grades/agrupar.ts`) e **não** em
contas a pagar: aquela tela é fila de pagamento e a ordem dela é o vencimento. Agrupar ali
substituiria a urgência pela ordem dos grupos. Lá a categoria entra como tira de fichas
filtráveis no topo, que responde "quanto devo para Atração?" sem reordenar nada.

### Atalhos e navegação
**I** início · **E** eventos · **C** comparativo · **M** mensal · **N** criar evento · **?** lista.

### Módulos, e o que cada um resolve
`categorias`, `canais`, `pessoas`, `locais` (cadastros globais) · `eventos` · `custos` · `receitas` ·
`recorrentes` (custo fixo mensal, fase 8) · `cronograma` (campanha e posts, fase 9) ·
`relatorios` (cálculos puros + exportação CSV; **não tem repository**, lê pelos services dos
outros) · `organizacao` (perfil e equipe).

### Três lugares onde a arquitetura foi dobrada de propósito

Estão documentados no código e em DESAFIOS.md; não "corrija" nenhum sem ler o porquê.

1. **`eventos/repository.copiarCampanha`** escreve em `campanha` e `post_planejado`, que são
   de outro módulo. A duplicação precisa ser atômica, e chamar outro service abriria outra
   transação em outra conexão. Custos e receitas já eram copiados assim.
2. **`organizacao/repository.convitePorId`** é a única função sem `organizacaoId`. Quem abre
   um link de convite ainda não é membro de nada — exigir o tenant tornaria a pergunta
   impossível de responder.
3. **`member` e `invitation` não têm RLS.** São tabelas do Better Auth e não seguem a
   convenção que `rls.sql` varre. Ali o `where` do repository é a defesa INTEIRA, e o teste de
   isolamento cobre isso explicitamente.

### Dívidas conhecidas
- **Abas: montagem em lote logo após o primeiro paint** (`components/ui/abas.tsx`). A aba ativa
  monta no primeiro render; as demais montam TODAS JUNTAS num único efeito, sem escalonar e sem
  `requestIdleCallback` — o objetivo é terminar antes que o usuário consiga clicar (~200ms de
  reação humana), não "quando o navegador tiver folga". Uma tentativa anterior escalonava o
  pré-aquecimento com `useTransition`, mas transição pode ADIAR a aparição do conteúdo — o clique
  parecia ter delay. Ver DESAFIOS.md 1.18. As grades renderizam SÓ um layout (tabela ou cards) via
  `useEhCompacto()`, nunca os dois montados. Juntas, cortaram a árvore da tela do evento em ~65%
  (DESAFIOS.md 1.17).
- **Grade em cards no celular: feita.** Custos e receitas têm cartão empilhado abaixo de `md`
  (`CartaoDeCusto`/`CartaoDeReceita`), reusando as MESMAS células e o MESMO hook da tabela —
  editar no cartão salva igual e é otimista igual. As peças comuns estão em `grades/cartao.tsx`.
- **Reordenar por toque: feito.** `SetasDeOrdem` (↑↓) funciona em toque e no teclado; o arrastar
  da tabela (HTML5 DnD, sem toque) continua no desktop. O hook de custos ganhou `mover()`; a
  grade de receitas tem o equivalente inline.
- Alvo de toque: a classe `.alvo-de-toque` (globals.css) estende a região clicável para 44px
  por pseudo-elemento, sem mexer no desenho, e se desliga em ponteiro fino. Está aplicada nos
  botões pequenos de lista; **ao criar botão com menos de 32px de altura, use ela.**
- **Sentry: instrumentação pronta, telemetria opt-in.** `instrumentation.ts` (+ `.client`,
  `sentry.server.config.ts`, `sentry.edge.config.ts`) existem e são no-op sem DSN. A captura é
  explícita em `lib/api.ts` (`registrarNoSentry`), porque o `responder()` engole o erro antes
  do `onRequestError` do framework. **Falta só a conta**: definir `SENTRY_DSN` e
  `NEXT_PUBLIC_SENTRY_DSN` liga tudo, sem tocar em código.
- Trocar de organização não tem tela. O login carimba `activeOrganizationId` com a primeira
  organização de que a pessoa é membro; quem tiver duas fica presa na primeira.
- O cronograma não tem versão de celular própria: a grade de sete colunas encolhe, mas fica
  apertada. Mesma família de dívida da grade de custos.
- ESLint avisa que o plugin do Next não foi detectado no flat config; as regras de
  `next/core-web-vitals` entram via `FlatCompat` e funcionam, mas vale migrar quando o
  `eslint-config-next` publicar flat config nativo.

---

## 10. Antes de entregar qualquer mudança

```bash
npm run verificar
```

Isso roda typecheck, lint (incluindo as fronteiras de arquitetura), os testes unitários das
funções puras e o teste de isolamento de tenant. **Os quatro precisam passar.**

Se mexeu no schema:
```bash
npm run db:generate && npm run db:migrate
```
Migration é versionada e aplicada por comando. **Nunca alterar schema pelo painel do Neon.**

**Migration que MOVE dado tem que ser lida antes de rodar.** O `db:generate` compara
schemas, não intenções: ao mudar um campo de tabela ele escreve `ADD` numa e `DROP` na outra,
sem nada no meio — o que apaga o dado em silêncio. O passo de cópia entra à mão entre os dois.
Ver DESAFIOS.md 1.28.
Antes de aplicar migration destrutiva em produção, teste num branch do Neon.

---

## 11. O que não fazer

- Não criar tabela separada para DJ, funcionário, promoter e fornecedor. É `pessoa` com `tipos`.
- **Local É cadastro** (`modules/locais`), desde a migration 0006. O campo de texto livre em
  `evento` não existe mais: `evento.local_id` referencia o cadastro, e o nome vem por join
  (`localNome`). A capacidade do local SUGERE a do evento quando ela está vazia, e nunca
  sobrescreve — são números diferentes: lotação física contra lotação operada.
- Não representar dinheiro em ponto flutuante, em lugar nenhum.
- Não usar `new Date()` para lógica de fuso.
- Não transformar estado de interface em rota.
- Não chamar `revalidatePath` após edição de célula.
- Não instalar biblioteca de calendário, de máscara de input, de date picker pesado ou de state
  manager global. Radix, `Intl` e estado local resolvem.
- Não montar monorepo.
- Não implementar cobrança de assinatura.
- Não aceitar `organizacao_id` vindo do cliente.
- Não atualizar `better-auth` nem `drizzle-orm` no meio do desenvolvimento (versões fixadas sem
  `^` de propósito).
- **Não adicionar nada da lista "fora do escopo" da seção 2 da especificação sem perguntar
  antes.** Bilheteria, pagamento, upload de arquivo, integração com Meta/Instagram, ranking de
  engajamento, cursos, landing page, rateio de custo entre eventos, acesso de usuário externo,
  push, app nativo, offline, multi-idioma e multi-moeda estão todos fora.
