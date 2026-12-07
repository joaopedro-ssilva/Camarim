# CLAUDE.md

Contexto operacional para agentes trabalhando neste repositório.

A especificação funcional completa está em `docs/especificacao-mvp.md`. **Ela é a
fonte da verdade sobre O QUE construir.** Este arquivo cobre COMO o projeto está construído,
o que já foi decidido, e as armadilhas que já custaram tempo aqui.

Leia `docs/DESAFIOS.md` antes de mexer em banco, autenticação, dinheiro ou fuso horário. Quando
o código ou este arquivo citam "DESAFIOS.md 1.42", é a seção 1.42 dele.

Onde fica cada coisa fora do código: `docs/` guarda a especificação, os desafios, a auditoria de
produto (`AUDITORIA-DE-PRODUTO.md`), o registro do plano que a executou (`PLANO.md`), o que foi
decidido e ainda não começou (`ROADMAP.md`), o plano e o manual da VPS (`DEPLOY-VPS.md`), a
revisão de fluxos, modelo de dados e LGPD com o que falta em ordem (`REVISAO-DE-FLUXOS-E-LGPD.md`),
a análise da modelagem do banco com o que melhorar (`MODELAGEM-DO-BANCO.md`), o módulo de estoque
com o porquê de cada decisão (`ESTOQUE.md`), o teste de uso por perfil de produtor
(`JORNADAS-DE-PRODUTOR.md`), a análise de planos (`FREEMIUM.md`) e o kit da marca (`docs/marca/`). `faculdade/` e
`migracao/` existem só na máquina e estão no `.gitignore`: a primeira é material de
apresentação, a segunda é dado real de cliente.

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
npm run db:seed          # organização de exemplo: 7 eventos (um por situação), 35 custos
                         # com `-- --repopular`, APAGA os dados da organização demo e semeia de novo
npm run db:reset         # DERRUBA o schema public (só banco local) e o schema drizzle
npm run db:generate      # gera migration a partir do schema Drizzle

npm run test             # testes unitários (funções puras)
npm run test:integracao  # isolamento de tenant, exige banco de verdade
npm run auditar:layout   # layout em 7 larguras contra o build no ar (start + seed); sai 1 se achar algo

./scripts/vps/deploy.sh  # NA VPS: puxa, constrói, migra, sobe (docs/DEPLOY-VPS.md seção 4)
```

**CI:** `.github/workflows/verificar.yml` roda em todo push e PR: migrations, `verificar`, build,
seed e `auditar:layout`. Até 2026-11-18 ele NÃO existia, apesar de este arquivo dizer que o
isolamento era "bloqueante no CI" (DESAFIOS.md 1.48).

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

6. **O vocabulário de cenário tem UM lugar:** `modules/relatorios/domain/cenario.ts`.
   "Previsto" é o lado do plano em TODA a aplicação — Início, comparativo, as duas grades, o
   CSV e a landing. "Pago" significa **uma coisa só**: dinheiro que saiu do caixa. O que o custo
   acabou sendo chama-se "Valor final". Para trocar o par, troque lá e em lugar nenhum mais.
7. **Dinheiro é inteiro em centavos, sempre.** Nunca float, nem temporariamente. Toda conta
   passa por `lib/money.ts`. Percentual é inteiro em pontos-base (bps): 10% = 1000.
8. **Nada de `new Date()` para lógica de fuso.** Tudo passa por `lib/dates.ts`.
9. **`revalidatePath` após edição de célula é proibido.** A grade é cache do TanStack Query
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
    contas/            a fila de pagamento da organização e a linha de conta que
                       ela compartilha com a aba do evento
    site/              a landing page (rota /) — peças que NÃO entram no app
    grades/agrupar.ts  pasta por categoria, usada pelas grades e por contas a pagar
  lib/
    tenant.ts          getContextoOrg() — única forma de descobrir o tenant
    ajustes.ts         quais telas a organização vê (a FORMA; o rótulo é do módulo)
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
    → comOrg(contexto) abre transação e seta app.organizacao_id (RLS) e app.usuario_id (autor)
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

**`getContextoOrg` lê em DOIS passos, e isso não é estilo.** O vínculo (`member`,
`organization`) vem por `semEscopo`, porque são tabelas do Better Auth fora do RLS. O perfil
(`perfil_organizacao`) vem por `comOrg`, porque tem `organizacao_id` e **é protegido como
qualquer tabela de dados**. Ler o perfil no mesmo `leftJoin` sem escopo devolvia NULL em toda
coluna, calado, e o fuso da organização nunca chegava à aplicação. Ver DESAFIOS.md 1.42 antes
de "simplificar" isso numa consulta só.

**Duas URLs de banco, e isto importa:**

| variável | papel | usada por |
|---|---|---|
| `DATABASE_URL` | papel de aplicação, sem `BYPASSRLS`, **não é dono das tabelas** | a aplicação |
| `DATABASE_URL_ADMIN` | dono das tabelas, faz DDL | `db:migrate`, `drizzle-kit` |

**Nunca coloque `DATABASE_URL_ADMIN` como `DATABASE_URL` na Vercel.** Superusuário e dono de
tabela ignoram RLS; se a aplicação conectar com um deles, as policies viram decoração. Isto
não é teórico — foi exatamente o que aconteceu na primeira tentativa aqui (ver `DESAFIOS.md`).

**No Neon isso é pior do que parece:** o papel que ele entrega, `neondb_owner`, tem
`rolbypassrls = true`, e papel com `BYPASSRLS` **não é alcançado nem por `FORCE ROW LEVEL
SECURITY`**. Separar `camarim_app` lá é obrigatório, não cautela. DESAFIOS.md 1.41.

**Camada 3 — acesso por evento.** O dono pode limitar um membro a eventos escolhidos, como editor
ou leitor (`db/sql/acesso.sql`). São policies **RESTRICTIVE** por cima do isolamento: só podem
FECHAR, nunca abrir dado de outra produtora. Toda tela recorta sozinha — Início, Comparativo, CSV —,
e tabela nova que ninguém classificou fica INVISÍVEL para o restrito, não aberta. A tela pergunta o
papel à mesma função das policies (`papel_no_evento`). DESAFIOS.md 1.45 antes de mexer.

`npm run test:integracao` prova as duas camadas com banco de verdade e **é bloqueante no CI**.
Ele também falha se aparecer um repository novo sem cobertura.

---

## 6. Convenções

### Banco
- Tabela e coluna em **português, snake_case, tabela no singular**.
- `id` uuid com `gen_random_uuid()`. Toda tabela de dados tem `organizacao_id`, `criado_em`,
  `atualizado_em`; toda editável tem `criado_por` e `atualizado_por`.
- Dinheiro: `bigint`, sufixo `_centavos` obrigatório.
- Percentual: `integer` em pontos-base, sufixo `_bps` obrigatório (10% = 1000), desde a migration
  0016. `bpsDePercentual` sobrou só para a ENTRADA do formulário e para ler o histórico antigo do
  registro de atividade, onde `percentual` e `percentual_taxa` ainda aparecem como `10.00`.
- Lista fechada nova: `text` + CHECK, não `enum` do Postgres (`MODELAGEM-DO-BANCO.md` 3.3).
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
- Toda mutação é otimista, com reversão e aviso claro em caso de falha. A grade diz "Salvando…" e
  "Salvo" em texto pequeno (`grades/indicador-de-salvamento.tsx`) — nunca spinner.
- **Excluir linha não pergunta: oferece "Desfazer".** A linha some na hora e o DELETE só sai
  6,5s depois (`grades/exclusao-adiada.ts`). Não troque por "excluir e recriar no desfazer" —
  DESAFIOS.md 1.48.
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

## 8. Direção visual — design system "Noite / Lima / Violeta"

O desenho veio do Claude Design: o design system e, depois, as telas Entrar e Eventos · cartaz.
**Ele venceu a seção 10 da especificação e qualquer decisão visual anterior deste arquivo** —
foi o que o dono do produto decidiu. Os HTML exportados foram implementados e saíram do
repositório; **a fonte da verdade visual agora é o código**: os tokens de `globals.css` e esta
seção. Onde o design mudou feature ou estrutura (rascunho,
pagamento parcial, canal com taxa, uso da categoria), o design também venceu: DESAFIOS.md 1.38.

Os tokens estão em `src/app/globals.css` com os nomes do design (`--noite-*`, `--lima-*`,
`--violeta-*`, `--rosa-*`, `--ambar-*`) e apelidos semânticos por cima (`--acento`,
`--valor-apurado`, `--valor-previsto`, `--critico`, `--atencao`). **Componente usa o apelido,
nunca a escala crua** — é o que deixa o tema claro traduzir tudo num lugar só.

Continua valendo da especificação: densidade, figuras tabulares, movimento só depois de ação.

### As regras de cor

1. **Lima é AÇÃO e APURADO.** Botão primário (gel lima), item de navegação ativo, anel de
   foco — e o número que já aconteceu: resultado apurado, recebido, pago (`--valor-apurado`,
   `<Valor lucro />`).
2. **Violeta é ORÇADO.** Número que ainda é plano (`<Valor previsto />`, `--valor-previsto`),
   status `confirmado`, série "orçado" no gráfico. "Isto já aconteceu?" se responde pela cor
   antes de ler o rótulo.
3. **Rosa é negativo e vencido** (`--critico`). **Âmbar é atenção** (em aberto, planejado).
   Nada mais usa essas duas.
4. **Cifra de apoio fica neutra.** Receita esperada, custo previsto, percentual: sem cor. Cor em
   cifra é conclusão — numa linha de sete números, um ou dois têm cor. Se todo número brilhar,
   o resultado negativo deixa de saltar, e ele é a informação mais importante da tela.

Status do evento (`TOM_STATUS`, `eventos/domain/evento.ts`): rascunho apagado, planejado âmbar,
confirmado violeta, realizado lima, cancelado rosa.

### Materiais

Quatro, cada um com lugar (classes em globals.css):

| classe | onde |
|---|---|
| `.solido` | tabela, formulário, painel de dado — a maior parte da tela |
| `.vidro-fino` | botão secundário, barra de filtro, controle segmentado |
| `.vidro` | hero, indicadores, menu, faixa de aviso, resumo do evento |
| `.gel-lima` | a ação principal — uma por tela |

O conteúdo fica sobre `.palco`: dois focos de luz radiais (lima e violeta) no topo. É o único
gradiente de fundo do sistema; não crie outro.

### A camada de IDENTIDADE

Evento e categoria têm cor própria (`lib/cores.ts`). Ela responde "quem é" — não "o que fazer"
(ação) nem "como está" (sinal) —, e por isso fica em lugar pequeno.

- **Paleta FECHADA de seis cores**, as do design: `neutra`, `violeta`, `lima`, `rosa`, `ambar`,
  `lilas`. Nunca seletor livre — cor livre produz escolha sem contraste num dos dois temas.
- **O banco guarda o SLUG**, nunca o hex: cada slug resolve para variáveis com versão clara e
  escura. Os slugs da paleta antiga de oito (`indigo`, `turquesa`…) foram remapeados pela
  migration 0008, e o mapa `LEGADO` de `lib/cores.ts` cobre qualquer valor que escape.
- **Sem escolha, a cor é DERIVADA do nome**, ignorando dígitos: "Sexta Baile · edição 14" e
  "· edição 15" compartilham a cor da série.
- **Lugar pequeno**: emblema com iniciais, ponto, régua, e a `faixa` em tom suave no cabeçalho
  de grupo e nas fichas. `texto` nunca vai sozinho sobre o fundo, só junto da `faixa`.
- **Tipo de pessoa classifica, não identifica**: cor FIXA por tipo em `COR_DO_TIPO`
  (`pessoas/schema.ts`) — DJ lima, promoter âmbar, equipe violeta, fornecedor neutra, outro
  lilás. É o mapa do design.

Peças: `EmblemaDeEvento`, `PontoDeCategoria`, `ReguaDeCor` (`ui/identidade.tsx`),
`SeletorDeCor` e `SeletorDeCorEmLinha` (`ui/seletor-de-cor.tsx`). No formulário do evento a cor
se troca colada ao nome: o emblema ao lado do campo muda enquanto se digita, e as seis cores
ficam logo abaixo.

**Imagem só em dois lugares: a logo da produtora e a foto do cartaz** (2026-11-13, a pedido do
dono do produto). Sem elas, iniciais em bloco de cor e a arte gerada pela cor continuam sendo o
tratamento pretendido, não um buraco. Emblema de evento, ponto de categoria e pessoa NÃO ganham
foto. Toda imagem é recomprimida no servidor antes de ser guardada — DESAFIOS.md 1.46.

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
2. **Exatamente uma coluna sem largura — e o mínimo da tabela RESERVA a dela.** Duas
   dividiriam a sobra entre si e o vão vazio voltaria pelo meio da tabela. E o `minWidth` é
   a soma de TODAS, a de ações incluída: sem a reserva, num notebook a coluna de ações ficava
   com quase nada e, alinhada à direita, transbordava para a ESQUERDA, por cima da Situação
   (o print do Daniel, DESAFIOS.md 1.47). `colSpan` errado num rodapé cria uma coluna
   fantasma sem largura, que rouba metade da sobra — conte as colunas de cada linha.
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

**Dentro da pasta não há coluna de categoria.** O cabeçalho do grupo já diz "Atração";
repetir "Atração" em cada linha abaixo dele é ruído puro — foi a primeira reclamação do dono do
produto ao ver as pastas. Mover a linha para outra categoria é um botão de ícone (etiqueta) na
coluna de ações, que aparece no hover ou no foco como o de excluir
(`grades/mover-para-categoria.tsx`). No modo "Lista" a coluna Categoria volta, porque ali o
valor é a única pista da categoria.

### A marca do produto

A marca é o **kit "porta entreaberta"** (`docs/marca/kit/`, v1, 2026-11-18), feito pelo dono do
produto; onde cada peça entrou está em `docs/marca/favicon.md`. Barra lateral, telas de
autenticação e landing abrem com `Marca` (`components/layout/marca.tsx`): a porta + o nome
**desenhado** (vetor do kit, não fonte). O cabeçalho do celular usa `SinalDaMarca pequeno` (a
porta de fresta aberta, que o kit manda abaixo de 32px). Favicon, ícone do iPhone, ícones de
instalação (`app/manifest.ts`), imagem de compartilhamento e o topo dos e-mails saem do mesmo kit.

- **Cores da marca são do kit**, em `--marca-*` (globals.css), não da escala do app: Luz
  `#cbf24a` e Papel no escuro; tudo Coxia no claro, porque o kit proíbe verde sobre fundo claro.
  O `data-tema` mais próximo decide — nenhuma tela escolhe cor de marca na mão.
- **O nome no logotipo é vetor**: é o único lugar em que `Camarim` não sai de
  `NOME_DO_PRODUTO` (`lib/marca.ts`), que continua valendo para todo texto e `aria-label`.
  Trocar o codinome (seção 1) agora inclui trocar o vetor e os PNG do kit.
- A fonte de interface que o kit sugere (Instrument Sans) **não** entrou: a interface segue
  Archivo e Syne. Trocar é decisão de design à parte.

A marca do produto não compete com a da conta: logo abaixo dela, o seletor de organização
mostra o quadrado com as iniciais da produtora — "que sistema é este" contra "em que conta eu
estou".

### Escala

A raiz voltou a **100%**. Os 110% de antes existiam para compensar uma escala miúda; o design
system foi desenhado a 100% e, com os 110%, tudo ficava um degrau maior que o desenho.

Toda a escala continua em rem. Breakpoints, raio, borda e o alvo de toque de 44px são
constantes físicas. Largura da rota: `max-w-rota` (`--container-rota`, 90rem).

Toda tabela larga mora no seu próprio `overflow-x: auto` — dentro de `overflow-hidden` a
última coluna é CORTADA, não rolada. Captura de tela não distingue cortado de rolável: meça
`scrollWidth` contra `clientWidth`. Na grade, o rolador leva `.rolagem-lateral`: sombra na
borda enquanto há coluna escondida daquele lado.

### Largura: decida pelo CONTEÚDO, não pela janela

A barra lateral come 264px e aparece a partir de **`lg` (1024px)**; abaixo disso é cabeçalho e
barra de baixo (com "Mais", para o resto da navegação). Por isso **`md:`/`lg:` em layout de
conteúdo mentem**: a janela de 1024 tem ~760px de conteúdo. O `<main>` é `@container`, e
layout de dentro dele usa **container query**:

- `@2xl` 42rem · `@3xl` 48rem · `@4xl` 56rem · `@5xl` 64rem — de CONTEÚDO.
- Tabela de leitura: lista empilhada abaixo de `@4xl`; colunas de apoio (margem, público,
  pagantes, ticket, horário) só de `@5xl`. **O nome é o que nunca encolhe**: tem a linha dele, e
  a etiqueta de situação vai para a segunda linha. Lado a lado, o nome sumia atrás da etiqueta.
- Duas colunas de painel: `@4xl` ou `@5xl`, conforme o que cabe medido.
- `md:`/`lg:` de JANELA continuam certos para o que é da janela: a casca, e modal (que vai
  por portal para fora do `<main>` e não enxerga o contêiner).

`container-type` aplica *layout containment*: `position: fixed` dentro do `<main>` se posiciona
pelo `<main>`, não pela janela. Elemento fixo novo dentro de página vai por portal.

**Toque não tem hover.** Ação de linha que nasce `opacity-0` e acende no hover fica visível
sempre em `@media (hover: none)` — regra única em globals.css, que já cobre as que vierem.

**Para revisar layout, meça em várias larguras** (DESAFIOS.md 1.47): 390, 820, 1024, 1280,
1366, 1536 e 1920, com o mouse sobre as linhas de grade. 1280 e 1366 são os notebooks — foi ali
que o bug do print morava, e nenhuma captura a 1440 o mostraria.

### Tipografia

Três famílias, pelo design, **auto-hospedadas** em `src/app/fontes/` via `next/font/local`
(o `next/font/google` quebrava em build limpo — fonte variável vem em URL sem extensão; ver
`docs/DEPLOY-VPS.md`). Fonte nova: baixe o woff2 latino para lá. **Syne** para display (título de página,
título de modal, logotipo; classe `.display`, pesos 600/700/800), **Archivo** para todo o
resto, e **Instrument Serif** só na PORTA (telas de entrada e landing, ver abaixo). Cifra
dominante: `.cifra`. Número em tabela: `.num` (figuras tabulares).

Escala (tokens em globals.css): `text-2xs` 11, `text-xs` 12,5, `text-sm` 14 (corpo),
`text-base` 14,5, `text-md` 15, `text-lg` 19, `text-xl` 22, `text-2xl` 28 (título de página),
`text-3xl` 52 (resultado do mês no Início), `text-4xl` 72 (pagantes no ponto de equilíbrio).

**Não existe nenhum `text-[Npx]` no projeto.** Tamanho que a escala não tem se discute na
escala, não se escapa dela.

### O cartaz e a porta: duas vozes fora da escala

Duas famílias tipográficas fechadas moram em classes do globals.css, e não na escala `--text-*`,
porque não valem para o resto da interface:

- **Cartaz** (`.cartaz` + `.cartaz-secao/-grande/-titulo/-valor/-medio/-meta/-miudo/-mini/-glifo`):
  Archivo condensado (`wdth` 66), caixa alta. Só no cartão de evento do modo Cartaz, nos
  títulos "Próximas/Passadas" e nos cartazes decorativos (mural da entrada, landing).
- **Porta** (`.titulo-de-entrada` e a família `.site-*`): Instrument Serif com o trecho final em
  itálico lima (`<Destaque>` / `<Acende>`). Só nas telas de autenticação e na landing.

A arte do cartaz (`ui/cartaz.tsx`) nasce da cor de identidade: dois focos de luz, dois brilhos
e a retícula, com posições sorteadas pelo id do evento — mesmo evento, mesmo cartaz, no
servidor e no cliente. **Toda camada de uma pilha em `grid-area: 1/1` é `relative`**: filtro e
opacidade criam contexto de empilhamento e, sem isso, a arte cobre o conteúdo (DESAFIOS.md 1.40).

**Eventos tem dois modos, estado local:** Cartaz (padrão; Próximas e Passadas pelo dia civil,
foto opcional que sobe para o Blob — DESAFIOS.md 1.46) e Tabela (a leitura densa). **A entrada é sempre
escura**: o wrapper tem `data-tema="escuro"`, e o `:root` do globals.css também vale para esse
atributo num elemento.

**Na landing, animação contínua só em `transform` e `opacity` de peça SEM filtro.** Ela piscava
em notebook (DESAFIOS.md 1.47): `backdrop-filter` em peça que se mexe (use `.vidro-parado`),
`filter: blur` em elemento animado, filtro SVG ao vivo (`feTurbulence` — vira imagem de fundo)
e laço que some e volta (barra que encolhe a zero, aviso que sai e entra) estão fora. Cresce
ou entra UMA vez e fica.

**A landing (`/`, `components/site/`) pode o que o app não pode**: animação contínua, títulos
de até 108px com `clamp()`, cor em quase tudo. É Server Component sem JavaScript de cliente
(`<details>` nas perguntas, animação só CSS), e quem está logado é redirecionado ao Início.
Três regras dela:

- **Alterna escuro e claro**, por `data-tema` em cada folha (`app/page.tsx`): promessa e
  problema no escuro, como funciona e recursos no claro, público e segurança no escuro,
  perguntas e convite no claro. O tema escolhido no app não vale ali.
- **No claro, lima não é tinta** (1,3:1 no branco). `Acende` vira marca-texto e `Sobrancelha`
  desce para o lima escuro — classes `.site-acende` e `.site-tom-lima`. Pedaço do app desenhado
  numa folha clara é painel ESCURO com o próprio `data-tema`.
- **Sem preço**, por decisão do dono do produto (2026-11-11). Quando voltar, entra em
  `fechamento.tsx` e em nenhum outro lugar da página.

Gradiente com cor no fim em classe arbitrária (`bg-[radial-gradient(...),#0b0a11]`) **não
funciona**: o Tailwind lê o valor como `background-color`, o CSS sai inválido e o fundo some
em silêncio. Separe: `bg-[#0b0a11] bg-[image:radial-gradient(...)]`.

### Caixa

**Caixa de frase em tudo** — título, botão, item de navegação, status. "Início", "Precisa de
atenção", "Em aberto".

**Caixa alta com espacejamento aberto (`.rotulo`) só em rótulo estrutural pequeno**: grupo da
barra lateral, cabeçalho de coluna, rótulo de campo e de métrica. Nunca sobre conteúdo.

### Forma e movimento

Raios do design: `--raio-pequeno` 8px (chip), `--raio` 12px (botão, campo), `--raio-medio`
16px, `--raio-grande` 22px (card). Cartão só onde existe navegação de verdade — moldura sem
destino é decoração.

Movimento só em `transform` e `opacity` — nunca `width`, `height` ou `box-shadow` em lista.
Durações: `--dur-1` 80ms (hover), `--dur-2` 140ms (camada flutuante), `--dur-3` 220ms
(diálogo). **Um único movimento automático por tela**; no Início é o crescimento das barras.

### Atalhos de teclado

`useAtalho`, em `src/components/ui/atalho.tsx`, registra a tecla num contexto — então o painel
aberto com `?` é gerado a partir do que existe de verdade na tela, e não de uma lista escrita à
mão que envelhece. Atalho nunca dispara com o foco num campo de texto. A legenda aparece dentro
do botão, pela prop `tecla` do `Botao`.

Hoje: **N** criar evento, **I** início, **E** eventos, **P** contas a pagar, **C** comparativo,
**M** mensal, **S** estoque, **/** busca da tela, **Ctrl+K** (⌘K) ir para qualquer tela ou evento, **?** lista de
atalhos. Atalho `mod+tecla` vale DIGITANDO e com diálogo aberto; letra solta não. Atalho de tela que o ajuste desligou recebe `ativo: false` e
não se registra.

O provedor usa **dois contextos** — a função de registrar e a lista dos registrados. Num só, a
lista mudava o valor do contexto, o que re-disparava o efeito de registro de todo atalho, que
mudava a lista de novo: laço infinito em toda tela. Ver DESAFIOS.md 1.11 antes de "simplificar"
isso de volta para um contexto.

### Peças comuns, para uma tela nova nascer certa

Todas as telas seguem o design system — inclusive as que ele não desenhou (autenticação,
carregamento, páginas legais), feitas com as mesmas peças:

- Rota: `<Rota>` + `<CabecalhoDePagina>` (`layout/cabecalho.tsx`). Contêiner, calha e título
  em Syne já resolvidos.
- Painel de dado: `Painel` (`ui/basicos`). Destaque em vidro: `Vidro`.
- Filtro: `ControleSegmentado`, `BarraDeVidro`, `CampoDeBusca` (`ui/segmentado.tsx`). Filtro
  é estado local, nunca URL.
- Aviso: `FaixaDeAviso` (`ui/faixa-de-aviso.tsx`). Aviso repetido se AGREGA numa faixa — sete
  linhas dizendo "vencida" competiriam com a agenda.
- Liga/desliga: `Interruptor`. Chip: `Etiqueta` e `Selo`. Cifra: `Valor` (`lucro`,
  `previsto`) e `Percentual`.
- Ícone: `ui/icones.tsx`, na grade de 24 do design. Não instale biblioteca de ícones.
- Tabela de leitura: `.tabela-leitura`, com lista empilhada abaixo de `@4xl` de conteúdo — rolagem lateral
  esconde justamente a coluna de valor. Grade editável: `.grade-densa`. **Não embrulhe a grade
  em `overflow-hidden`**: isso mata o `sticky` do cabeçalho numa lista longa.
- Rótulo de domínio mora no módulo, em caixa de frase (`ROTULO_STATUS`, `ROTULO_TIPO_CANAL`,
  `ROTULO_USO`, `ROTULO_FORMA_PAGAMENTO`, `ROTULO_PAPEL`…). Nunca escreva o rótulo na tela.

### Gráfico

`components/ui/grafico-de-barras.tsx` é a única figura de barras do sistema; Início,
Comparativo e Mensal são adaptadores finos sobre ela. Dois tons: `neutro` (barras em vidro
cinza, o pico um degrau mais claro, só o destaque em gel lima) e `series` (lima apurado,
violeta orçado, valor escrito em cima). Base no zero, prejuízo desce em rosa, escala
compartilhada entre positivo e negativo. **Não instale biblioteca de gráfico** para um segundo
tipo de figura sem checar antes o que ela custa no cliente.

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
| 0 | **parcial** | `db/`, `lib/`, `eslint.config.mjs`, `instrumentation*.ts`, `vercel.json` | **Em parte.** Neon (`sa-east-1`), Vercel (`gru1`, fixado em `vercel.json`), Resend e Vercel Blob **estão no ar** como demo — ver "Produção hoje" abaixo. Falta o Sentry, que segue no-op sem DSN. DESAFIOS.md 1.41 e 2.12. |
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
faltando: a 0 depende de infraestrutura que o dono do produto precisa contratar (o DSN do
Sentry) e a 10 tem lacunas de verificação, não de recurso. Nenhuma outra fase
tem pendência.

Esta distinção existe porque "pronto" chapado nas onze linhas escondia justamente o que falta
para o sistema rodar fora desta máquina.

### Produção hoje (2026-11-13)

> **Em transição para uma VPS própria** (Oracle ARM, tudo em Docker, banco incluído; imagens e
> backup no Cloudflare R2). O código está pronto e testado; falta a VPS ser preparada. Plano,
> passo a passo e manual de operação: `docs/DEPLOY-VPS.md`. Até a virada, a tabela abaixo vale.

| Peça | Estado |
|---|---|
| Site | `https://www.appcamarim.com.br` (o `camarim-demo.vercel.app` redireciona para ele), deploy a cada push em `main` |
| Banco | Neon, **migrations até a 0020** aplicadas, com `rls.sql`, `acesso.sql`, `constraints.sql` e `auditoria.sql` |
| E-mail | Resend com subdomínio verificado da empresa do dono do produto; `RESEND_API_KEY` e `EMAIL_REMETENTE` na Vercel. Entrega provada para `delivered@resend.dev` — os modais "Em breve" de e-mail sumiram |
| Imagens | Vercel Blob `camarim-blob` (GRU1), OIDC com `BLOBCAMARIM_STORE_ID`. Envio, recompressão e exclusão provados no site publicado |
| Sentry | não ligado (sem DSN) |
| Domínio próprio | `appcamarim.com.br`, desde 2026-12-06. `BETTER_AUTH_URL` e `NEXT_PUBLIC_APP_URL` na Vercel apontam para o `www`; com o endereço antigo nelas, entrar dava 403 `INVALID_ORIGIN` |

**Subir mudança que tem migration: migration no Neon PRIMEIRO, push depois.** O código novo
consulta tabela e coluna que só existem depois dela; na ordem inversa, toda tela quebra até a
migration rodar. A ordem certa não quebra nada: o código antigo ignora o que é novo no banco.
A credencial de DDL do Neon fica em `.env.neon.local` (fora do git):
`set -a; . ./.env.neon.local; set +a; npm run db:migrate`.

**Migration que REMOVE ou renomeia coluna é o caso inverso e vai em DOIS passos** (0016 e 0017):
primeiro acrescenta, copia e mantém um gatilho-ponte; sobe o código e confirma em `/api/saude`
(`versao` é o commit publicado); só então remove. Na mesma migration, o código antigo quebraria
até o deploy terminar. Backup antes (`pg_dump`) e ensaio numa cópia restaurada. O dump do Neon traz
`SET (pg_attver=...)`, que Postgres comum recusa: filtre essas linhas ao restaurar.

**Termos e política descrevem o que o código FAZ.** Mudou o que se guarda, por quanto tempo ou
com quem se compartilha (fornecedor novo, Sentry ligado, a VPS)? O texto em `components/legal/`
muda junto, e `VERSAO_DOS_TERMOS` sobe — o modal pede o aceite de novo a todo mundo. Os dados que
mudam sem mudar o texto (responsável, `FORNECEDORES`) moram em `lib/termos.ts`. O modal fica
desligado enquanto `RESPONSAVEL` tiver campo vazio (`TERMOS_COMPLETOS`): não se pede aceite de
documento com lacuna. O que falta de LGPD, em ordem: `docs/REVISAO-DE-FLUXOS-E-LGPD.md`.

**Pendente de segurança:** a senha do `neondb_owner` apareceu numa conversa de desenvolvimento e
precisa ser trocada no painel do Neon (e o `.env.neon.local`, atualizado).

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
| Pastas por categoria, faixa de cor | seção 8 |
| **Design system** (Noite/Lima/Violeta) em todas as telas | seção 8 |
| Evento em `rascunho`; categoria com `uso` (evento, fixo, ambos) | migration 0008 |
| Pagamento PARCIAL, forma de pagamento e comprovante (só a forma) | migration 0008, `custos/comprovante.ts`, `api/custos/[id]/pagamento` |
| Canal de venda com taxa; receita com canal | migration 0008, DESAFIOS.md 1.37 |
| Seletor de organização na barra lateral; dados e exclusão da organização | `layout/casca.tsx`, `components/organizacao/` |
| Eventos em **cartaz** (modo padrão), com foto opcional | `eventos/cartaz-de-evento.tsx`, `ui/cartaz.tsx`, migration 0009 |
| Entrar com mural de cartazes, "manter conectado" e a mesma moldura em toda tela de auth | `app/(auth)/layout.tsx`, `layout/cartao-de-entrada.tsx` |
| **Landing page** na rota `/` | `app/page.tsx`, `components/site/`, DESAFIOS.md 2.20 |
| **Fila de pagamento da organização** (`/a-pagar`), atalho **P** | `components/contas/` |
| **Ajustes de tela por organização**, com as seis perguntas do primeiro acesso | `lib/ajustes.ts`, `organizacao/domain/primeiras-perguntas.ts`, migration 0010 |
| **Modo orçamento**: desligado, a linha de custo tem UM valor | `grades/grade-de-custos.tsx` |
| **Resumo da festa em uma página**, para mandar ao sócio | `eventos/resumo-em-uma-pagina.tsx` |
| **Sem imposto em lugar nenhum** (2026-11-12) | `relatorios/domain/calculos.ts`, ver abaixo |
| **Cadastro rápido sem sair da tela**: local no formulário do evento, categoria no "Adicionar" das grades, pessoa na célula | `cadastros/formulario-de-{local,categoria,pessoa}.tsx`, `grades/adicionar-por-categoria.tsx` |
| **Perguntas do primeiro acesso em modal obrigatório** | `organizacao/primeiras-perguntas.tsx`, montado por `layout/casca.tsx` |
| **Trocar a própria senha** em Configurações | `organizacao/alterar-senha.tsx` |
| **Trocar o próprio nome** em Configurações | `organizacao/seu-nome.tsx`, regra em `lib/nome-da-pessoa.ts`, barrada também no gancho do Better Auth (`lib/auth.ts`) |
| **Termos de uso e política de privacidade** por extenso (2026-11-19), com aceite de versão nova em modal obrigatório | `components/legal/`, dados variáveis em `lib/termos.ts`, `organizacao/aceite-dos-termos.tsx`, ver abaixo |
| **Sair da organização** (quem não é dono) e **reenviar convite** | `lib/sair-da-organizacao.ts`, `api/equipe/sair`, `organizacao/equipe.tsx`, DESAFIOS.md 1.49 |
| **Referência só para a mesma organização**: chave composta `(coluna, organizacao_id)` em toda referência entre tabelas de dados, e o service conferindo pessoa e local | `db/sql/constraints.sql` (fim), DESAFIOS.md 1.49 |
| **Registro de atividade anonimiza quem foi excluído** (pessoa apagada ou anonimizada, comprador de venda externa) | gatilhos `zz_anonimizar*` em `db/sql/auditoria.sql`, DESAFIOS.md 1.50 |
| **Registro de acesso por seis meses** (Marco Civil, art. 15) e limpeza de sessão e tentativa expiradas, no login | `registro_de_acesso` (migration 0015), `lib/registro-de-acesso.ts`, `lib/limpeza.ts` |
| **Exportar a organização inteira** (.zip com planilhas e `dados.json`), só o dono; a zona de perigo oferece antes de excluir | `relatorios/service/exportacao-da-organizacao.service.ts`, `lib/zip.ts`, `api/organizacao/exportar` |
| **Tornar dono e deixar de ser dono**; o dono sai se houver outro dono | `organizacao.service.{tornarDono,deixarDeSerDono}`, `organizacao/equipe.tsx` |
| **Excluir a própria conta** (regra do dono único no gancho `beforeDelete`) e **trocar o próprio e-mail** (aprova no atual, confirma no novo) | `lib/exclusao-de-conta.ts`, `organizacao/{excluir-conta,trocar-email}.tsx`, DESAFIOS.md 1.50 |
| **Estoque**: livro de movimentos com saldo derivado, folha da festa, mínimo no Início. Quantidade, nunca dinheiro no resultado | `modules/estoque`, `components/estoque`, migration 0018, `docs/ESTOQUE.md` |
| **Livro de pagamentos**: vários por conta. `valor_pago`, forma e comprovante de `custo_evento` são RESUMO, escrito por gatilho; nunca grave neles | tabela `pagamento`, migration 0019, `custos/domain/pagamento.ts`, `db/sql/constraints.sql` |
| **Custo fixo por mês na fila de Contas**: a conta do mês não é gravada, nasce da vigência e do livro. `pagar_desde` impede cobrar meses antigos | `recorrentes/domain/competencia.ts`, `contas/fila-de-pagamento.tsx` |
| **A receber**: `recebe_em` e `recebido_em` em `receita_evento`. Vender não é receber: a data não muda o resultado da festa | migration 0020, `receitas/domain/recebimento.ts`, `contas/fila-de-recebimento.tsx` |
| **Arquivados e excluir de vez**: só o dono, só arquivado, digitando o nome. O estoque da festa fica no saldo | `eventos/eventos-arquivados.tsx`, `evento.service.excluirDeVez` |
| **Configurações em abas** (Organização, Equipe, Sua conta, Dados e segurança) e **aparelhos conectados**, sem token nem IP no navegador | `organizacao/{abas-de-configuracoes,sessoes-abertas}.tsx`, `lib/sessoes.ts` |
| **Desfazer** em cadastros, posts e custos fixos; **Ctrl+K** acha pessoa, categoria, local e item de estoque; **ações de linha num "⋯"** no toque | `grades/exclusao-adiada.ts`, `layout/paleta-de-comandos.tsx`, `grades/menu-da-linha-no-toque.tsx` |
| **Marca nova** (kit "porta entreaberta") no sistema todo | `layout/marca.tsx`, `docs/marca/` |
| **Modal "Em breve"** nas funções que dependem de e-mail ou de armazenamento, quando o ambiente não os tem | `lib/email-disponivel.ts`, `lib/armazenamento.ts`, `ui/modal-em-breve.tsx` |
| **Registro de atividade** (só o dono vê), escrito por gatilho do banco | `modules/auditoria`, `db/sql/auditoria.sql`, migration 0012, DESAFIOS.md 1.44 |
| **Imagens**: logo da produtora e foto do cartaz, no Vercel Blob | `lib/armazenamento.ts`, `lib/imagem.ts`, migration 0014, DESAFIOS.md 1.46 |
| **Interface da revisão de front** (2026-11-18): preferências lembradas, Ctrl+K, desfazer, densidade, descrição grudada, listas em lotes, CI com auditoria | `lib/preferencias.ts`, `layout/paleta-de-comandos.tsx`, `grades/exclusao-adiada.ts`, `scripts/auditar-layout.mjs`, DESAFIOS.md 1.48 |
| **Acesso por evento**: o dono escolhe os eventos de cada membro, como editor ou leitor | `db/sql/acesso.sql`, `organizacao/acesso-por-evento.tsx`, migration 0013, DESAFIOS.md 1.45 |

**Não há imposto no sistema**, por decisão do dono do produto (2026-11-12): um percentual sobre a
receita bruta inteira errava mais do que acertava — ingresso de plataforma já chega líquido, e o
imposto costuma valer só para algumas receitas. Resultado = receita − custos, margem = resultado
÷ receita, ponto de equilíbrio sem o termo do imposto. A coluna `evento.percentual_imposto` saiu
na migration 0017 (o que estava digitado ficou no backup de 2026-11-22, em `migracao/backups/`).
Quando voltar, volta **por receita**, não por evento — e entra em `calculos.ts` primeiro.

**Toda escolha de cadastro tem a saída "cadastrar novo" ao lado**: quem cria a primeira festa
de uma conta nova não tem local, categoria nem pessoa, e mandar para Cadastros no meio do
formulário perdia o que já tinha sido digitado. O formulário de cadastro abre POR CIMA, e o
item salvo volta já escolhido. Os formulários moram em arquivo próprio em `components/cadastros/`
justamente para serem abertos de mais de um lugar.

**"Adicionar custo/receita" pergunta a categoria.** Criava sempre na primeira da lista, e com
as pastas (o padrão) a linha caía em "Atração" sem coluna de categoria à vista. Na pasta, o "+"
do cabeçalho cria direto nela.

**Pagamento parcial** é `valor_pago_centavos` com status binário: "Parcial" é DERIVADO (pendente
com pago > 0) e "em aberto" é devido − pago em toda soma de pendência. **O comprovante é só a
forma:** só o nome do arquivo é gravado — upload continua fora do escopo
(DESAFIOS.md 1.38). **A taxa do canal é informativa**: não entra no resultado (DESAFIOS.md 1.37).

**Fora de escopo por decisão, não por esquecimento:** modal para adicionar custo (o dono do
produto adiou).

### As abas do evento, e o que cada uma é

Custos · Receitas · Contas a pagar · Vendas externas · Divulgação · Ponto de equilíbrio.
"Divulgação" é o cronograma da campanha (módulo `cronograma`); o nome da aba é o do design.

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
**I** início · **E** eventos · **P** contas a pagar · **C** comparativo · **M** mensal ·
**S** estoque · **N** criar evento · **/** buscar · **Ctrl+K** ir para · **?** lista.

**Preferência de VISUALIZAÇÃO é da pessoa, num cookie** (`lib/preferencias.ts`,
`usePreferencia`): Cartaz ou Tabela, Pastas ou Lista, densidade da grade, filtro de Contas a
pagar, período e ordem do Comparativo. O servidor lê o cookie e já desenha certo; não vai para o
banco. Ajuste de TELA (o que a organização vê) continua em `perfil_organizacao` — são coisas
diferentes, e a diferença é de quem é a escolha.

### Módulos, e o que cada um resolve
`categorias`, `canais`, `pessoas`, `locais` (cadastros globais) · `eventos` · `custos` · `receitas` ·
`recorrentes` (custo fixo mensal, fase 8) · `cronograma` (campanha e posts, fase 9) ·
`estoque` (itens e livro de movimentos; quantidade, sem entrar no resultado) ·
`auditoria` (registro de atividade; só lê — quem escreve é o gatilho do banco) ·
`relatorios` (cálculos puros + exportação CSV; **não tem repository**, lê pelos services dos
outros) · `organizacao` (perfil e equipe).

### Os ajustes de tela, e como mexer neles

Nove interruptores por organização, em `perfil_organizacao` (migration 0010; Estoque na 0018). Eles existem porque
os perfis de produtor **não pedem recursos diferentes: pedem quantidades diferentes da mesma
tela**. Quem faz uma festa por mês recebia seis abas, oito colunas e três valores por linha.

Quatro regras, e as quatro são de desenho, não de gosto:

1. **A FORMA mora em `lib/ajustes.ts`, o RÓTULO em `modules/organizacao/schema.ts`.** A forma
   está em `lib/` porque `lib/tenant.ts` precisa dela e a fronteira do ESLint não deixa `lib`
   importar módulo — e porque `getContextoOrg` já lê `perfil_organizacao`, então os ajustes
   chegam a toda tela **sem uma ida extra ao banco**.
2. **Escondem, NUNCA apagam.** Desligar Divulgação guarda os posts. Quem religar em seis meses
   encontra o que digitou.
3. **Toda TELA nasce à vista.** Quem pular o questionário recebe todas as telas; esconder é
   opt-in. A exceção é `usarOrcamento`, que não é tela: **nasce desligado** (migration 0011,
   decisão do dono do produto em 2026-11-12) — quem chega quer lançar o que gastou, e a segunda
   coluna de dinheiro era o primeiro atrito da grade. Organização que já existia guardou o valor.
4. **Esconder o item de menu NÃO é esconder a tela.** A rota também responde `notFound()`. E
   atalho de tela escondida não se registra, senão a tecla leva a um lugar que não está na barra.

**Lista fixa, nunca sistema genérico de chaves de funcionalidade.** São oito telas e cerca de dez
chaves possíveis: testar as combinações de um mecanismo genérico custa mais do que ele resolve.
Ajuste novo entra em `NOMES_DE_AJUSTE` e o typecheck cobra o resto.

**O modo orçamento é o único que não esconde tela.** Desligado, a linha de custo tem UMA coluna
de dinheiro. E ele **não mudou cálculo nenhum**, porque o botão "Pagar" da própria linha já
preenchia o valor final com o previsto. A tentação é fazer a coluna única escrever os dois
campos de uma vez: **não faça.** `temRealizado` passaria a ser verdadeiro em toda festa, e uma
festa de dezembro apareceria como apurada em novembro, em lima, no Início e no comparativo.

**As seis perguntas** (`organizacao/domain/primeiras-perguntas.ts`) são função pura com teste,
e não um `if` no formulário: resposta ligada ao ajuste errado esconde uma tela que a pessoa
precisava, e ela não tem como saber que existia. Em TELA o mapa **só desliga**; a única coisa
que uma resposta liga é o orçamento ("Planejo antes"), que nasce desligado.

**As perguntas são um modal obrigatório**, montado pela casca em QUALQUER rota enquanto
`onboarding_em` é nulo e o papel pode gerenciar cadastros: fundo escurecido, sem X, sem Esc,
sem clique fora (`Modal` com `obrigatorio`). Como página, com a barra lateral clicável, quem
clicava num item saía sem responder. Obrigatório é DECIDIR, não responder: "Deixar como está"
continua sendo botão de verdade. `/comecar` virou redirecionamento para o Início. Atalho de
teclado não dispara com o foco dentro de diálogo (`ui/atalho.tsx`) — senão "E" levava a tela
de trás para Eventos por baixo do modal.

---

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
- Trocar de organização: o seletor da barra lateral usa `organization.setActive` do Better
  Auth. O login abre a ÚLTIMA organização usada — a da sessão mais recente que ainda aponta para
  uma organização da pessoa (gancho `session.create` em `lib/auth.ts`). Quem saiu de todos os
  aparelhos perde esse histórico e entra na primeira.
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
- **Não rodar `prettier`.** O código é formatado à mão, em ~100 colunas, sem ponto e vírgula e
  com aspas simples; não há config nem dependência. Rodar sem opções reescreve o arquivo
  inteiro e produz um diff de 900 linhas onde a mudança eram 40. DESAFIOS.md 1.43.
- **Não ler tabela com `organizacao_id` fora de `comOrg`**, nem num `leftJoin`. O RLS nega em
  silêncio e o join devolve NULL em toda coluna — o que cai no padrão e parece funcionar.
  DESAFIOS.md 1.42.
- Não implementar cobrança de assinatura.
- Não aceitar `organizacao_id` vindo do cliente.
- Não atualizar `better-auth` nem `drizzle-orm` no meio do desenvolvimento (versões fixadas sem
  `^` de propósito).
- **Não adicionar nada da lista "fora do escopo" da seção 2 da especificação sem perguntar
  antes.** Bilheteria, pagamento, upload de arquivo, integração com Meta/Instagram, ranking de
  engajamento, cursos, rateio de custo entre eventos, acesso de usuário externo, push, app
  nativo, offline, multi-idioma e multi-moeda estão todos fora. (A landing page também estava
  na lista; entrou a pedido do dono do produto — ver DESAFIOS.md 2.20. Upload também, mas SÓ
  para logo e foto do cartaz — DESAFIOS.md 1.46. Comprovante de pagamento continua só o nome.)
