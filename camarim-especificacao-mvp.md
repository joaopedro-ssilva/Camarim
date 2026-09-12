# Camarim — Especificação Técnica do MVP

> **Codinome.** O nome definitivo ainda não foi escolhido. `Camarim` é provisório e aparece apenas em textos de interface e no `package.json`. Não use o nome em nomes de tabela, coluna, módulo ou variável, para que a troca seja um find and replace indolor.

**Versão:** 1.0
**Público deste documento:** agente de desenvolvimento (Claude Code)
**Equipe:** um desenvolvedor
**Prazo alvo do MVP:** ~8 semanas

---

## 1. Contexto e objetivo

SaaS multi-tenant em modelo de assinatura para produtoras de eventos noturnos e casas de festa com **volume recorrente** de eventos (a partir de dez por ano). O produto substitui a planilha e o grupo de WhatsApp na gestão financeira e operacional de cada evento.

O valor central é **não digitar duas vezes**: cadastros globais (pessoas, categorias, canais) são reaproveitados a cada evento, e um evento novo nasce da cópia do anterior. Casa noturna faz a mesma festa toda semana com estrutura de custo quase idêntica; se montar o orçamento da próxima leva menos de um minuto, o produto se paga.

O segundo valor é **histórico comparável**: orçado contra realizado, evento contra evento. É isso que sustenta a assinatura a partir do terceiro mês de uso.

### Não é

Não é plataforma de bilheteria. Não vende ingresso, não processa pagamento de cliente final, não emite ticket. Receita de bilheteria entra como número digitado pelo usuário.

Não é sistema contábil. Não tem plano de contas, regime tributário, conciliação bancária nem emissão de nota.

Não é ferramenta de publicação em redes sociais. O cronograma é um calendário de planejamento, sem integração e sem publicar nada.

---

## 2. Escopo do MVP

### Dentro

| Área | Entregas |
|---|---|
| Base | Cadastro, login, organização, convite de membros, papéis |
| Cadastros globais | Pessoas e parceiros, categorias de custo e receita, canais de post |
| Evento | Criar, editar, listar, arquivar, **duplicar evento anterior** |
| Custos | Linhas de custo por evento, orçado e realizado, valor fixo ou percentual, status de pagamento |
| Receitas | Linhas de receita por evento, previsto e realizado, público pagante e cortesia |
| Contas a pagar | Visão das pendências do evento, marcar como pago |
| Custos recorrentes | Custos fixos mensais e apuração mensal simples |
| Ponto de equilíbrio | Simulador de quantos pagantes zeram o evento |
| Cronograma | Campanha vinculada a evento, calendário de posts planejados |
| Dashboards | Do evento e comparativo entre eventos |
| Exportação | CSV do resultado do evento |

### Fora, explicitamente

Bilheteria e pagamento. Cobrança de assinatura (os primeiros clientes são cobrados por Pix e ativados manualmente). Upload de arquivo de qualquer tipo. Integração com Meta Ads ou Instagram. Ranking de engajamento. Módulo de cursos. Construtor de landing page. Rateio de custo entre eventos. Acesso de usuários externos (DJ, promoter). Notificação por push. Aplicativo nativo. Modo offline. Multi-idioma e multi-moeda.

> Se durante o desenvolvimento surgir a tentação de incluir algo desta lista, pare e pergunte. Nenhum item aqui entra sem decisão explícita.

---

## 3. Stack

| Camada | Escolha |
|---|---|
| Framework | Next.js 15, App Router, TypeScript estrito |
| Runtime | Node (nunca Edge em rota que toca o banco) |
| Estilo | Tailwind CSS |
| Componentes | Radix UI primitives, componentes próprios em `src/components/ui`. **Não usar shadcn/ui CLI, Mantine, Chakra ou MUI.** |
| Estado de servidor | TanStack Query |
| Tabelas | TanStack Table |
| Gráficos | Recharts |
| Formulários | react-hook-form + Zod |
| ORM | Drizzle |
| Banco | PostgreSQL no Neon (usar connection pooler) |
| Autenticação | Better Auth com plugin `organization` |
| E-mail | Resend |
| Testes | Vitest |
| Erros | Sentry |
| Deploy | Vercel |

### Regras de dependência

Fixar versão exata de `better-auth` e `drizzle-orm` no `package.json` (sem `^`). Não atualizar autenticação no meio do desenvolvimento.

Antes de adicionar qualquer dependência não listada acima, verificar se o problema se resolve com o que já existe. Bibliotecas de calendário, date picker pesado, máscara de input e state manager global estão vetadas: são resolvíveis com Radix, `Intl` e estado local.

---

## 4. Arquitetura

Repositório único, uma aplicação, um deploy. **Não é monorepo.** Não usar workspaces, Turborepo ou pacotes internos.

```
src/
  app/
    (auth)/                    login, cadastro, aceitar convite
    (app)/
      dashboard/
      eventos/
      eventos/[id]/            visão, custos, receitas, cronograma
      cadastros/               pessoas, categorias, canais
      financeiro/              custos recorrentes, apuração mensal
      configuracoes/           organização, membros
    api/
  modules/
    pessoas/
    categorias/
    eventos/
    custos/
    receitas/
    recorrentes/
    cronograma/
    relatorios/
  db/
    schema/                    schema Drizzle por domínio
    migrations/
    index.ts
  components/
    ui/                        primitivos próprios sobre Radix
    layout/
  lib/
    auth.ts                    configuração Better Auth
    tenant.ts                  contexto de organização
    money.ts                   aritmética em centavos
    dates.ts                   fuso e virada de dia
```

### Anatomia de um módulo

```
modules/custos/
  domain/          funções puras: cálculo, validação de regra. Sem I/O.
  service/         orquestra, abre transação, aplica autorização
  repository/      único lugar que importa Drizzle
  schema.ts        contratos Zod de entrada e saída
  types.ts
```

### Regras invioláveis

1. Componente e rota **nunca** importam repository. Só service.
2. Um módulo **nunca** importa o repository de outro módulo. Chama o service do outro.
3. Todo repository recebe `organizacaoId` como primeiro argumento, obrigatório e tipado. Não existe função de repository sem ele.
4. `organizacaoId` vem **sempre** da sessão no servidor. Nunca do corpo da requisição, nunca de query string, nunca de campo escondido no formulário.
5. `domain/` não importa nada de `db/`, de `next/` nem de biblioteca de I/O. Se precisar, o desenho está errado.

Configurar ESLint com `eslint-plugin-boundaries` (ou `import/no-restricted-paths`) para bloquear as violações 1, 2 e 5 em tempo de lint. Sem a regra automatizada, a arquitetura se erode em três meses.

---

## 5. Multi-tenancy e segurança

### Isolamento

Modelo: banco único, schema único, coluna `organizacao_id` em toda tabela de dados.

Existe **uma** função de contexto:

```ts
// lib/tenant.ts
export async function getContextoOrg(): Promise<{
  organizacaoId: string
  usuarioId: string
  papel: 'owner' | 'admin' | 'member'
}>
```

Ela lê a sessão do Better Auth e a organização ativa. Todo service começa chamando ela. Nenhum outro caminho para descobrir o tenant existe no código.

### Defesa em profundidade

Ativar Row Level Security nas tabelas de dados como segunda camada, com política baseada em variável de sessão setada pelo pool de conexão. Se a aplicação errar o filtro, o banco recusa.

### Teste obrigatório

Escrever um teste que, para cada função exportada de repository, verifica que dados de outra organização não retornam. Esse teste é bloqueante no CI. O vazamento de tenant é a falha mais grave possível num produto financeiro e é sempre causado por uma query esquecida.

### Autenticação

Better Auth com plugin `organization`. Papéis nativos `owner`, `admin`, `member` mapeiam para dono, gestor e visualizador na interface. Usar os nomes do plugin no banco e traduzir só na exibição.

Configurar rate limit em login, cadastro e recuperação de senha. Não vem ligado por padrão.

E-mails transacionais via Resend: verificação de conta, recuperação de senha, convite de membro.

### Autorização por papel

| Ação | owner | admin | member |
|---|---|---|---|
| Ver dados | sim | sim | sim |
| Criar e editar evento, custo, receita | sim | sim | não |
| Gerenciar cadastros globais | sim | sim | não |
| Convidar e remover membros | sim | não | não |
| Excluir organização | sim | não | não |

Verificação de papel acontece no **service**, não no componente. A interface esconde botões por conveniência, não por segurança.

### LGPD

O sistema armazena dados pessoais de terceiros (DJs, equipe, promoters, fornecedores). Requisitos mínimos do MVP:

- Página de política de privacidade e termos de uso, aceitos no cadastro com registro de data e versão.
- Exclusão de pessoa deve remover ou anonimizar o registro, não apenas ocultar.
- Exportação dos dados da organização em CSV já está no escopo e serve ao direito de portabilidade.
- Não coletar CPF, RG, endereço, foto ou qualquer dado sensível no MVP. Nome, telefone, e-mail, Instagram e chave Pix bastam.

---

## 6. Modelo de dados

### Convenções

Nomes de tabela e coluna em **português, snake_case, singular** para tabela.
Chave primária `id` do tipo `uuid` com default `gen_random_uuid()`.
Toda tabela de dados tem `organizacao_id`, `criado_em`, `atualizado_em`.
Toda tabela editável tem `criado_por` e `atualizado_por` referenciando usuário.

**Dinheiro é sempre `bigint` em centavos.** Nunca `float`, `real`, `double`, `number` para valor monetário. Sufixo `_centavos` obrigatório na coluna. Toda aritmética passa por `lib/money.ts`. Divisão arredonda com regra explícita e documentada.

Percentual é `numeric(5,2)` representando pontos percentuais (ex: `10.00` = 10%).

Datas com hora são `timestamptz`, gravadas em UTC. Datas sem hora são `date`.

### Tabelas de autenticação

Geradas pelo Better Auth e gerenciadas pelo Drizzle: `user`, `session`, `account`, `verification`, `organization`, `member`, `invitation`. Não modificar o schema gerado; estender via tabela própria.

### `perfil_organizacao`

Extensão de `organization`. Um para um.

| Coluna | Tipo | Nota |
|---|---|---|
| organizacao_id | uuid PK FK | referencia `organization.id` |
| nome_fantasia | text | |
| timezone | text | default `America/Sao_Paulo` |
| criado_em, atualizado_em | timestamptz | |

### `pessoa`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| nome | text NOT NULL | |
| tipos | text[] NOT NULL | valores: `dj`, `equipe`, `promoter`, `fornecedor`, `outro`. Uma pessoa pode ter mais de um. |
| telefone | text | |
| email | text | |
| instagram | text | |
| valor_padrao_centavos | bigint | sugerido ao vincular em custo |
| chave_pix | text | |
| observacoes | text | |
| ativo | boolean default true | |

Índice: `(organizacao_id, nome)`.

### `categoria`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| nome | text NOT NULL | |
| natureza | enum `custo` \| `receita` | |
| ordem | integer | ordenação manual |
| ativo | boolean default true | |

Único: `(organizacao_id, nome, natureza)`.

### `canal_post`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| nome | text NOT NULL | criado livremente pelo usuário |
| ordem | integer | |
| ativo | boolean default true | |

### `evento`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| nome | text NOT NULL | |
| local | text | campo livre, não é entidade |
| data_inicio | timestamptz NOT NULL | |
| data_fim | timestamptz NOT NULL | **pode atravessar a meia-noite** |
| capacidade | integer | |
| status | enum | `planejado`, `confirmado`, `realizado`, `cancelado` |
| percentual_imposto | numeric(5,2) default 0 | sobre receita bruta |
| publico_pagante | integer | preenchido após o evento |
| publico_cortesia | integer | |
| observacoes | text | |
| arquivado_em | timestamptz | soft delete |

Índice: `(organizacao_id, data_inicio DESC)`.
Validação: `data_fim > data_inicio`.

### `custo_evento`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| evento_id | uuid FK | |
| categoria_id | uuid FK | |
| pessoa_id | uuid FK nullable | |
| descricao | text NOT NULL | |
| tipo_valor | enum `fixo` \| `percentual` | |
| valor_orcado_centavos | bigint | usado quando `tipo_valor = fixo` |
| percentual | numeric(5,2) | usado quando `tipo_valor = percentual` |
| valor_realizado_centavos | bigint nullable | null = ainda não realizado |
| status_pagamento | enum `pendente` \| `pago` | |
| data_vencimento | date nullable | |
| data_pagamento | date nullable | |
| ordem | integer | |

Custo percentual incide sobre a **receita bruta** do evento: prevista no cálculo do orçado, realizada no cálculo do realizado.

### `receita_evento`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| evento_id | uuid FK | |
| categoria_id | uuid FK | |
| descricao | text NOT NULL | |
| eh_bilheteria | boolean default false | usado no ticket médio |
| valor_previsto_centavos | bigint | |
| valor_realizado_centavos | bigint nullable | |
| ordem | integer | |

### `custo_recorrente`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| categoria_id | uuid FK | |
| descricao | text NOT NULL | |
| valor_centavos | bigint NOT NULL | |
| dia_vencimento | integer | 1 a 31 |
| vigencia_inicio | date NOT NULL | |
| vigencia_fim | date nullable | null = vigente |
| ativo | boolean default true | |

### `campanha`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| evento_id | uuid FK NOT NULL | campanha sempre pertence a um evento |
| nome | text | |
| data_inicio | date NOT NULL | |
| data_fim | date NOT NULL | |

### `post_planejado`

| Coluna | Tipo | Nota |
|---|---|---|
| id | uuid PK | |
| organizacao_id | uuid FK | |
| campanha_id | uuid FK | |
| canal_id | uuid FK | |
| data_hora | timestamptz NOT NULL | |
| titulo | text | |
| observacao | text | |
| status | enum | `planejado`, `publicado`, `cancelado` |

Validação: `data_hora` dentro da janela da campanha.

---

## 7. Regras de negócio e cálculos

Todas as funções abaixo vivem em `modules/relatorios/domain/` como funções puras, recebendo números e devolvendo números. **Cada uma tem teste unitário.** São o coração do produto; erro aqui destrói a confiança do usuário.

### Definições

```
receita_bruta_prevista   = Σ receita_evento.valor_previsto_centavos
receita_bruta_realizada  = Σ COALESCE(valor_realizado_centavos, 0)

imposto = receita_bruta × (percentual_imposto / 100)
receita_liquida = receita_bruta − imposto

custo_fixo       = Σ custos com tipo_valor = 'fixo'
custo_percentual = Σ (receita_bruta × percentual / 100) dos custos com tipo_valor = 'percentual'
custo_total      = custo_fixo + custo_percentual

resultado = receita_liquida − custo_total
margem    = resultado / receita_liquida × 100      (0 se receita_liquida = 0)

receita_bilheteria = Σ receitas com eh_bilheteria = true
ticket_medio = receita_bilheteria / publico_pagante   (0 se pagante = 0)
publico_total = publico_pagante + publico_cortesia
```

O par orçado e realizado usa a mesma fórmula com as colunas correspondentes. `valor_realizado` nulo conta como zero no total realizado, mas a interface distingue "não preenchido" de "zero".

### Ponto de equilíbrio

Quantos pagantes são necessários para o resultado ser zero, dado um ticket médio hipotético.

```
i = percentual_imposto / 100
p = Σ percentuais dos custos variáveis / 100
outras_receitas = receitas previstas que NÃO são bilheteria

contribuicao_por_pagante = ticket_medio × (1 − i − p)

se contribuicao_por_pagante <= 0:
    resultado = inviável, exibir aviso explicativo
senão:
    pagantes_necessarios = teto((custo_fixo − outras_receitas) / contribuicao_por_pagante)
    se custo_fixo <= outras_receitas: pagantes_necessarios = 0
```

A tela é um simulador: ticket médio e outras receitas são campos ajustáveis, e o resultado recalcula **no cliente, sem ida ao servidor**.

### Apuração mensal

```
resultado_mensal = Σ resultado dos eventos com data_inicio no mês
                   − Σ custos recorrentes vigentes no mês
```

Evento com status `cancelado` fica fora de qualquer agregação. Evento `arquivado` também.

### Fuso e virada de dia

Festa de sexta termina sábado de manhã. Portanto:

- Um evento **nunca** é representado por uma data única. Sempre `data_inicio` e `data_fim`.
- Agregação "eventos do mês" usa `data_inicio`.
- Exibição converte de UTC para o timezone da organização. Nunca usar `new Date()` do navegador para formatar sem passar por `lib/dates.ts`.

---

## 8. Funcionalidades por tela

### Login e onboarding

Cadastro por e-mail e senha, verificação de e-mail, recuperação de senha. No primeiro acesso, criação da organização com nome. Convite de membro por e-mail com escolha de papel.

### Lista de eventos

Tabela com nome, data, local, status, resultado realizado e margem. Filtro por status e por período. Botão de criar evento. Ação de duplicar em cada linha.

### Criar e duplicar evento

Formulário curto: nome, local, data e hora de início e fim, capacidade, percentual de imposto.

**Duplicar** abre o mesmo formulário pré-preenchido com os dados do evento de origem e sugere a data da semana seguinte. Ao confirmar, copia todas as linhas de custo e receita com os **valores orçados e previstos**, e zera os realizados, o status de pagamento e as datas de pagamento. Copia também a estrutura da campanha, deslocando as datas dos posts proporcionalmente. Esta é a funcionalidade mais importante do produto; ela precisa levar menos de um minuto do clique ao evento pronto.

### Visão do evento

Cabeçalho com nome, data, status. Cards de receita, custo, resultado e margem, cada um mostrando orçado e realizado lado a lado. Abas internas para custos, receitas, contas a pagar e cronograma. **As abas são estado local, não rota.**

### Custos e receitas

Grade editável no desktop, lista de cards no celular.

Colunas de custo: categoria, descrição, pessoa, tipo de valor, orçado, realizado, vencimento, status.

Comportamento obrigatório:
- Tab move para a próxima célula, Enter salva e desce uma linha, Esc cancela a edição.
- Ao selecionar uma pessoa, o `valor_padrao_centavos` dela preenche o orçado se estiver vazio.
- Totais por categoria e total geral recalculam **no cliente, instantaneamente**.
- Salvar dispara PATCH da linha isolada, com atualização otimista.
- Adicionar linha insere no fim e foca a primeira célula.
- Reordenar por arrastar (campo `ordem`).

### Contas a pagar

Filtro das linhas de custo com `status_pagamento = pendente`, ordenado por vencimento. Total em aberto. Marcar como pago em um clique, com data de pagamento preenchida com hoje e editável.

### Ponto de equilíbrio

Simulador descrito na seção 7. Mostra também o ticket médio real do último evento como referência.

### Cronograma

Define início e fim da campanha. Renderiza grade de mês cobrindo a janela, com os dias fora dela esmaecidos. Clicar num dia abre o formulário de post: canal, hora, título, observação. Post aparece como chip no dia. Marcar como publicado muda o estado visual.

**Calendário implementado à mão**, sem biblioteca. É uma grade de sete colunas gerada a partir da data de início da semana. Não instalar FullCalendar, react-big-calendar ou similar.

### Dashboard geral

Resultado do mês corrente, eventos realizados no mês, próximos eventos, total a pagar em aberto somando todos os eventos, e gráfico de evolução do resultado dos últimos doze meses.

### Comparativo entre eventos

Tabela dos últimos eventos com receita, custo, resultado, margem, público pagante e ticket médio. Ordenável por qualquer coluna. Gráfico de barras de resultado por evento.

### Custos recorrentes

CRUD simples, mais um card na apuração mensal mostrando eventos do mês menos fixos do mês.

### Exportação

Botão no evento que gera CSV com todas as linhas de custo e receita e os totais. Geração no servidor, download direto. Nada de PDF.

---

## 9. Requisitos não funcionais

### Desempenho percebido — requisito de primeira classe

Este item tem peso igual ao de qualquer funcionalidade. O sistema anterior do cliente foi reprovado por mostrar spinner a cada clique.

**Regra de aceite:** depois do carregamento inicial de uma tela, a única coisa que pode exibir indicador de carregamento é a primeira busca de um dado ainda não carregado. Toda interação subsequente é instantânea ou otimista. Spinner ao trocar de aba, aplicar filtro, ordenar coluna, abrir modal ou editar célula é **bug**, não lentidão.

Como garantir:

- Server Component carrega o dado inicial da rota, uma vez. Tudo dentro é Client Component com estado.
- Aba, filtro, ordenação, expandir e modal são estado local. Não viram URL, não viram navegação.
- TanStack Query com `staleTime` configurado. Voltar a uma tela já visitada é instantâneo, com revalidação silenciosa em segundo plano.
- Toda mutação usa atualização otimista, com reversão e mensagem clara em caso de falha.
- Mutação é granular. Editar uma linha atualiza uma linha em cache. `revalidatePath` da página inteira após edição de célula é proibido.
- Todo cálculo derivado (totais, margem, ponto de equilíbrio) roda no cliente na hora. O servidor confirma depois.
- Meta: resposta percebida abaixo de 100 ms em interação local.

### Responsividade

Mobile first em navegação, dashboards, visão do evento e cronograma. As grades de custo e receita são desktop first, com uma versão em cards para telas estreitas. São duas interfaces para o mesmo dado; orçar tempo para isso.

### Qualidade

TypeScript em modo estrito, sem `any` e sem `@ts-ignore`.
Zod validando toda entrada de service, não só formulário.
Vitest cobrindo `domain/` de todos os módulos e o teste de isolamento de tenant.
Sentry configurado em servidor e cliente.
Acessibilidade básica: foco visível, navegação por teclado completa nas grades, `aria-label` em botão de ícone.

### Infraestrutura

Conexão ao Neon sempre pelo pooler. `runtime = 'nodejs'` explícito em toda rota que toca o banco.
Migrations versionadas pelo Drizzle, aplicadas por comando. Nunca alterar schema pelo painel.
Usar branching do Neon para testar migration destrutiva antes de aplicar em produção.
Variáveis de ambiente: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `RESEND_API_KEY`, `SENTRY_DSN`.

### Seed

Script de seed criando uma organização de exemplo com categorias e canais padrão em português, cinco pessoas, três eventos passados com custos e receitas preenchidos e um evento futuro. Necessário para desenvolver dashboards com dado realista.

Categorias de custo padrão sugeridas: Atração, Equipe, Estrutura, Segurança, Bebida, Marketing, Locação, Taxas.
Categorias de receita padrão: Bilheteria, Bar, Camarote, Aniversário, Patrocínio.
Canais padrão: Instagram, Stories, TikTok, WhatsApp.

---

## 10. Direção visual

O contexto é operação noturna, e a maior parte do uso acontece de madrugada ou no dia seguinte, com o usuário cansado. Interface escura por padrão, com clara disponível.

Prioridade absoluta é **densidade e legibilidade numérica**. Isto é uma ferramenta de trabalho, não uma landing page. Números em tabular figures para alinhar colunas. Hierarquia construída por peso e espaçamento, não por caixa colorida.

Evitar: card arredondado idêntico para tudo, sombra suave genérica sob cada bloco, gradiente decorativo, rótulo em caixa alta acima de cada seção, animação de entrada em cada elemento. Movimento existe apenas para mostrar o que mudou depois de uma ação do usuário.

Valor negativo em vermelho e positivo em neutro, nunca verde berrante. Margem negativa é a informação mais importante da tela e precisa saltar sem gritar.

Escrever em português do Brasil, tom direto, frase em caixa baixa. Botão diz o que faz: "Salvar evento", não "Confirmar". Tela vazia é convite para agir, não aviso de ausência.

---

## 11. Ordem de construção

Cada fase termina funcionando e implantada. Não avançar com fase anterior pela metade.

| Fase | Conteúdo |
|---|---|
| 0 | Projeto, Tailwind, Radix, Drizzle, Neon, Better Auth com organização, deploy na Vercel, Sentry, ESLint de fronteiras, `lib/tenant.ts`, `lib/money.ts`, `lib/dates.ts` |
| 1 | Cadastros globais: pessoas, categorias, canais. Serve para validar o padrão de módulo, grade e mutação otimista. |
| 2 | Evento: CRUD, lista, arquivar |
| 3 | Custos do evento, grade editável desktop e cards mobile |
| 4 | Receitas, cálculos de domínio com testes, cards de resultado |
| 5 | Contas a pagar e ponto de equilíbrio |
| 6 | Duplicar evento |
| 7 | Dashboards geral e comparativo |
| 8 | Custos recorrentes e apuração mensal |
| 9 | Cronograma de posts |
| 10 | Exportação CSV, convite de membros, polimento, acessibilidade |

Se o prazo apertar, cortar nesta ordem: cronograma, apuração mensal, comparativo. **Duplicar evento não é cortável.**

---

## 12. O que não fazer

Não criar tabela separada para DJ, funcionário, promoter e fornecedor. É uma tabela `pessoa` com `tipos`.

Não representar dinheiro em ponto flutuante, em nenhum lugar, nem temporariamente.

Não usar `new Date()` para lógica de fuso.

Não transformar estado de interface em rota.

Não chamar `revalidatePath` após edição de célula.

Não instalar biblioteca de calendário, de máscara ou de state manager global.

Não montar monorepo.

Não implementar cobrança de assinatura.

Não aceitar `organizacao_id` vindo do cliente.

Não adicionar funcionalidade da lista de "fora do escopo" sem perguntar antes.

---

## 13. Pendências de decisão

Nome definitivo e identidade visual. O codinome `Camarim` está isolado e é substituível.

Domínio, e-mail remetente verificado no Resend e conta na Vercel e no Neon precisam existir antes da fase 0.

Texto de política de privacidade e termos de uso. Necessário antes de qualquer usuário real entrar.

Preço e planos. Fora do escopo técnico do MVP, mas precisa estar definido antes dos primeiros clientes pagantes.
