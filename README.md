<div align="center">

<img src="docs/marca/kit/svg/icone/camarim-icone_luz.svg" alt="" width="84" />

# Camarim

### O caixa da sua festa, sem planilha.

Plataforma web de gestão financeira para produtores de eventos. Orçamento, contas a pagar e a
receber e o resultado de cada festa ficam num lugar só, e cada festa nova já nasce comparada
com as anteriores.

[![Verificar](https://github.com/joaopedro-ssilva/Camarim/actions/workflows/verificar.yml/badge.svg)](https://github.com/joaopedro-ssilva/Camarim/actions/workflows/verificar.yml)
![Testes](https://img.shields.io/badge/testes-322_passando-cbf24a?style=flat-square&labelColor=111310)
![Next.js](https://img.shields.io/badge/Next.js_15-111310?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-111310?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-estrito-3178C6?style=flat-square&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-RLS-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-111310?style=flat-square&logo=tailwindcss&logoColor=38BDF8)

**[Acessar o sistema](https://www.appcamarim.com.br)** ·
[Telas](#telas) ·
[Arquitetura](#arquitetura) ·
[Segurança](#segurança-e-privacidade) ·
[Rodar localmente](#rodar-localmente) ·
[Documentação](#documentação)

</div>

<br />

<img src="docs/imagens/landing.webp" alt="Página inicial do Camarim: o caixa da sua festa, sem planilha" width="100%" />

## Sobre

O produtor de festa controla o dinheiro em planilha. A cada edição digita de novo os mesmos
DJs e fornecedores, descobre o prejuízo semanas depois e não consegue dizer se a festa de hoje
foi melhor que a do mês passado. O Camarim troca a planilha por um sistema feito para esse
ciclo, apoiado em duas ideias:

- **Não digitar duas vezes.** Pessoas, locais, categorias e canais são cadastrados uma vez e
  reaproveitados. Uma festa nova nasce da cópia da anterior, com custos, receitas, vencimentos e
  campanha de divulgação.
- **Histórico comparável.** Todo número tem dois lados, previsto e realizado, e toda festa pode
  ser comparada com as outras e com o mês.

É um SaaS multi-inquilino: cada produtora tem a sua organização, com equipe, papéis e dados
isolados das demais dentro do próprio banco de dados.

> O Camarim não é bilheteria nem sistema contábil. Ele cuida do caixa da produção: o que entra,
> o que sai e o que sobra.

## Funcionalidades

| Área | O que faz |
|---|---|
| **Eventos** | Cartaz ou tabela, situação de rascunho a realizado, duplicar a festa anterior, foto do cartaz |
| **Custos e receitas** | Grade editável como planilha, pastas por categoria, previsto contra valor final, custo percentual (comissão), vendas externas com comprador |
| **Contas** | Fila de pagamento da organização inteira, pagamento parcial, vários pagamentos por conta, contas a receber, custo fixo mensal |
| **Análise** | Resultado do mês no Início, ponto de equilíbrio em pagantes, comparativo entre festas, apuração mensal com os custos fixos |
| **Operação** | Cronograma de divulgação, estoque com livro de movimentos e folha da festa, CSV e resumo da festa em uma página |
| **Equipe** | Papéis de dono, gestor e visualizador, acesso limitado por evento, convite por e-mail, registro de atividade |
| **Conta e LGPD** | Exportar a organização inteira em .zip, excluir a conta, trocar e-mail com dupla confirmação, aparelhos conectados, termos e política de privacidade |

## Telas

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/imagens/inicio.webp" alt="Tela Início" />
      <br /><sub><b>Início.</b> O resultado do mês, previsto contra apurado, e o que precisa de atenção.</sub>
    </td>
    <td width="50%" valign="top">
      <img src="docs/imagens/custos.webp" alt="Grade de custos de um evento" />
      <br /><sub><b>Evento.</b> A grade de custos por categoria, editável como planilha.</sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/imagens/eventos.webp" alt="Eventos em modo cartaz" />
      <br /><sub><b>Eventos.</b> Próximas e passadas, cada festa com a sua arte.</sub>
    </td>
    <td valign="top">
      <img src="docs/imagens/contas.webp" alt="Fila de contas a pagar" />
      <br /><sub><b>Contas a pagar.</b> Uma fila só, de todas as festas, por vencimento.</sub>
    </td>
  </tr>
  <tr>
    <td valign="top">
      <img src="docs/imagens/comparativo.webp" alt="Comparativo entre eventos" />
      <br /><sub><b>Comparativo.</b> Festa contra festa: resultado, margem e ticket médio.</sub>
    </td>
    <td valign="top">
      <img src="docs/imagens/mensal.webp" alt="Apuração mensal" />
      <br /><sub><b>Mensal.</b> O que sobra para a produtora depois dos custos fixos.</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="260" valign="top">
      <img src="docs/imagens/celular.webp" alt="Início no celular" width="240" />
    </td>
    <td valign="middle">
      <h3>Feito também para o celular</h3>
      <p>Quem produz festa fecha conta no meio da noite, com o telefone na mão. No celular a barra
      lateral vira barra inferior, as grades viram cartões que salvam igual à tabela, e toda
      ação de linha fica à vista sem depender de passar o mouse.</p>
      <p>O layout é decidido pela largura do <b>conteúdo</b> (container queries), não da janela, e
      uma auditoria automática mede cada tela em sete larguras, de 390 a 1920 px.</p>
    </td>
  </tr>
</table>

## Como funciona

```mermaid
flowchart LR
  A["Cadastros<br/>pessoas, locais,<br/>categorias, canais"] --> B["Evento<br/>orçamento previsto"]
  B --> C["Contas<br/>pagar e receber"]
  C --> D["Apuração<br/>valor final e público"]
  D --> E["Comparativo<br/>e Mensal"]
  D -. "duplicar para a próxima" .-> B
```

1. **Cadastre uma vez** os DJs, fornecedores, locais e categorias.
2. **Monte a festa**, ou duplique a anterior, com o orçamento previsto e os vencimentos.
3. **Pague e receba** pela fila da organização: parcial, à vista ou em várias vezes.
4. **Feche o caixa** com o valor final e o público, e veja a festa contra as anteriores.

## Arquitetura

Monólito modular em Next.js (App Router): um repositório, uma aplicação, um deploy. Cada domínio
é um módulo com três camadas, e as fronteiras entre elas são **verificadas pelo ESLint**
(`eslint-plugin-boundaries`): uma tela que importe um repositório não passa no CI.

```mermaid
flowchart LR
  UI["Tela ou<br/>rota de API"] --> S["service<br/>sessão, permissão,<br/>Zod, transação"]
  S --> O["comOrg<br/>app.organizacao_id<br/>na transação"]
  O --> R["repository<br/>único lugar<br/>com Drizzle"]
  R --> DB[("PostgreSQL<br/>RLS forçado")]
  S -.-> D["domain<br/>funções puras:<br/>cálculo e validação"]
  UI -.-> D
```

- **`domain/`** reúne as funções puras, sem I/O. Resultado, margem e ponto de equilíbrio são
  calculados pelas **mesmas funções** no servidor e no navegador, por isso a tela recalcula na
  hora em que um valor muda.
- **`service/`** descobre a organização pela sessão no servidor (nunca pelo que o cliente
  envia), confere a permissão, valida a entrada com Zod e abre a transação.
- **`repository/`** recebe `organizacaoId` como primeiro argumento, obrigatório e tipado, e
  filtra por ele.

Módulos: `eventos` · `custos` · `receitas` · `recorrentes` · `cronograma` · `estoque` ·
`relatorios` · `categorias` · `pessoas` · `locais` · `canais` · `organizacao` · `auditoria`.

### Desempenho percebido

A regra de aceite é que, depois do carregamento da tela, **nenhum clique mostra spinner**:

- o servidor carrega o dado inicial uma vez e o entrega ao cache do TanStack Query;
- toda edição é otimista, com reversão e aviso em caso de falha ("Salvando…", "Salvo");
- excluir não pede confirmação: a linha some na hora e o botão "Desfazer" fica 6,5 s à vista;
- aba, filtro e ordenação são estado local, não navegação;
- o custo próprio da aplicação é de 15 a 30 ms por rota no build de produção, com autenticação
  e banco incluídos.

## Segurança e privacidade

O isolamento entre produtoras é feito em três camadas, e cada uma funciona sozinha:

1. **Aplicação.** Todo repositório filtra por `organizacao_id`, que vem da sessão no servidor.
2. **Banco.** Row Level Security ligado e forçado em toda tabela de dados. A aplicação conecta
   com um papel sem `BYPASSRLS` que não é dono das tabelas: se o código esquecer o filtro, o
   banco nega.
3. **Acesso por evento.** Políticas restritivas, que só podem fechar, deixam um membro ver ou
   editar apenas os eventos que o dono escolheu.

Um teste de integração contra PostgreSQL de verdade prova as camadas a cada push e falha se
surgir um repositório sem cobertura. Além disso:

- o **registro de atividade** é escrito por gatilho do banco, e nem a aplicação consegue pulá-lo;
- referências entre tabelas usam chave composta `(id, organizacao_id)`, então nenhum registro
  aponta para dado de outra produtora;
- a autenticação (Better Auth) usa sessão em cookie, confirmação de e-mail e limite de tentativas;
- para a **LGPD**, há exportação de todos os dados, exclusão de conta e de organização,
  anonimização no registro de atividade, registro de acesso por seis meses (Marco Civil) e aceite
  versionado dos termos;
- imagens enviadas (logo e foto do cartaz) são recomprimidas no servidor antes de guardadas.

## Decisões de engenharia

- **Dinheiro é inteiro em centavos**, do banco (`bigint`) à tela, e toda conta passa por
  `lib/money.ts`. Percentual é inteiro em pontos-base. Não há ponto flutuante em lugar nenhum.
- **Fuso horário tem um só caminho**, `lib/dates.ts`. Instantes são guardados em UTC e lidos no
  fuso da organização, e a festa que vira a madrugada continua pertencendo ao dia em que começou.
- **Vocabulário único.** "Previsto", "Valor final" e "Pago" significam a mesma coisa em toda tela,
  no CSV e no resumo.
- **Design system próprio** ("Noite, Lima e Violeta"). Lima é o que já aconteceu, violeta é plano
  e rosa é prejuízo, então a cor responde "isso já aconteceu?" antes do rótulo.
- **Cada ajuste esconde, nunca apaga.** A produtora desliga as telas de que não precisa, e o que
  ela digitou continua guardado para quando religar.

## Stack

| Camada | Tecnologia |
|---|---|
| Aplicação | Next.js 15 (App Router, Server Components), React 19, TypeScript estrito |
| Dados no cliente | TanStack Query, com cache e mutações otimistas |
| Banco de dados | PostgreSQL 16 com Row Level Security, Drizzle ORM, 21 migrations versionadas |
| Autenticação | Better Auth com o plugin de organizações |
| Validação | Zod nos contratos de entrada dos serviços |
| Interface | Tailwind CSS 4, Radix UI e design system próprio, com gráficos e ícones desenhados no projeto |
| Infraestrutura | Vercel e Neon (São Paulo), Resend para e-mail, Vercel Blob para imagens, Docker para a VPS |
| Qualidade | Vitest, ESLint com fronteiras de arquitetura, GitHub Actions |

## Qualidade

```bash
npm run verificar   # tipos + lint + testes unitários + isolamento entre organizações
```

| Verificação | O que garante |
|---|---|
| TypeScript estrito | `strict` e `noUncheckedIndexedAccess`, sem `any` e sem `@ts-ignore` |
| ESLint | as cinco regras de arquitetura, como "tela nunca importa repositório" |
| 256 testes unitários | cálculos, regras de pagamento, datas e fuso, dinheiro e validações |
| 66 testes de integração | isolamento entre organizações e por evento, com banco e RLS reais |
| Auditoria de layout | sete larguras de tela num Chrome sem janela: texto sobreposto, corte e erro no console |

O CI roda em todo push na `main`, que publica o site, e em todo pull request, nesta ordem:
migrations, `verificar`, build de produção, seed e auditoria de layout.

## Rodar localmente

Pré-requisitos: **Node 20.11+** e **Docker**.

```bash
git clone https://gitlab.com/senac-projetos-de-desenvolvimento/2026-jo-o-pedro-da-silva/Camarim.git
cd Camarim
npm install
cp .env.example .env.local    # preencha BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run docker:up             # PostgreSQL 16 na porta 5433
npm run db:migrate            # migrations, RLS, constraints e papel de aplicação
npm run db:seed               # organização de demonstração com sete eventos
npm run dev                   # http://localhost:3000
```

Entre em `/entrar` com **demo@camarim.local** e a senha **camarim123**. Sem `RESEND_API_KEY`, os
e-mails de confirmação e de convite aparecem no console, e todos os fluxos funcionam sem conta
externa.

<details>
<summary><b>Todos os comandos</b></summary>

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` e `npm run start` | build de produção e servidor dele (meça fluidez aqui, não no `dev`) |
| `npm run verificar` | tipos, lint, testes unitários e isolamento entre organizações |
| `npm run test` | testes unitários das funções puras |
| `npm run test:integracao` | isolamento entre organizações, com banco de verdade |
| `npm run auditar:layout` | auditoria de layout em sete larguras, contra o build no ar |
| `npm run db:generate` | gera uma migration a partir do schema Drizzle |
| `npm run db:migrate` | aplica migrations, RLS, constraints e o papel de aplicação |
| `npm run db:seed` | popula a organização de demonstração (`-- --repopular` refaz) |
| `npm run db:reset` | derruba o schema do banco local |
| `npm run db:studio` | Drizzle Studio |

</details>

> **Duas URLs de banco.** `DATABASE_URL` é o papel de aplicação, sem `BYPASSRLS`.
> `DATABASE_URL_ADMIN` é o dono das tabelas, usado só por migration. Nunca use a de admin na
> aplicação: dono de tabela ignora o RLS, e o isolamento some sem nenhum sinal visível.

## Estrutura do repositório

```
src/
├── app/           rotas: (auth), (app) e api
├── modules/       um módulo por domínio, cada um com domain/, service/ e repository/
├── components/    interface e design system
├── db/            schema Drizzle, migrations e o SQL de RLS, constraints e auditoria
├── lib/           dinheiro, datas, sessão e organização ativa, autenticação
└── test/          isolamento entre organizações com banco real
docs/              especificação, decisões de projeto, LGPD, banco e implantação
scripts/           migrar, seed, auditoria de layout e implantação na VPS
```

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/especificacao-mvp.md`](docs/especificacao-mvp.md) | A especificação funcional: o que o sistema faz e por quê |
| [`docs/DESAFIOS.md`](docs/DESAFIOS.md) | Os problemas difíceis do projeto, como foram resolvidos e a que custo |
| [`docs/MODELAGEM-DO-BANCO.md`](docs/MODELAGEM-DO-BANCO.md) | Análise do modelo de dados |
| [`docs/REVISAO-DE-FLUXOS-E-LGPD.md`](docs/REVISAO-DE-FLUXOS-E-LGPD.md) | Revisão de fluxos e conformidade com a LGPD |
| [`docs/ESTOQUE.md`](docs/ESTOQUE.md) | O módulo de estoque e o porquê de cada decisão |
| [`docs/JORNADAS-DE-PRODUTOR.md`](docs/JORNADAS-DE-PRODUTOR.md) | Testes de uso com seis perfis de produtor |
| [`docs/DEPLOY-VPS.md`](docs/DEPLOY-VPS.md) | Plano e manual de implantação em VPS própria |
| [`CLAUDE.md`](CLAUDE.md) | Guia de contribuição: arquitetura, convenções e armadilhas conhecidas |

## Trabalho de conclusão

Desenvolvido por **João Pedro da Silva Silva** como Projeto de Desenvolvimento II do curso de
Análise e Desenvolvimento de Sistemas do **Centro Universitário UniSENAC Campus Pelotas**, em
2026, com o título *Camarim: Plataforma web de gestão inteligente para produtores de eventos*.

[Sistema em produção](https://www.appcamarim.com.br) ·
[Apresentação final](https://docs.google.com/presentation/d/1rIpvT5XbZ59p0f_-zW-ZkOYXlndgUoT2Xicfiio4F-g/edit?usp=sharing)

<br />

<div align="center">
  <img src="docs/marca/kit/svg/simbolo/camarim-simbolo_luz.svg" alt="" height="28" />
  <br />
  <sub>Para quem faz a noite acontecer.</sub>
</div>
