# Revisão de fluxos, modelo de dados e LGPD

**Data:** 2026-11-19 · **Escopo:** todos os fluxos do sistema, o modelo de dados e a aderência à
LGPD · **Método:** leitura do código e do schema (não das telas apenas), conferindo cada
afirmação no comportamento real — o que o sistema *faz*, não o que a documentação diz.

> Não substitui parecer jurídico. A parte de LGPD aponta o que o código cumpre e o que falta; os
> textos legais foram escritos para refletir o sistema com fidelidade e devem passar por um
> advogado antes da versão final.

---

## Resumo executivo

**O núcleo está sólido.** Isolamento entre produtoras em duas camadas (aplicação e banco),
dinheiro em centavos, papéis aplicados no servidor, registro de atividade à prova de alteração,
exclusão de pessoa que anonimiza de verdade, nenhum rastreador. Isso é raro em produto deste
tamanho e é o que mais pesa numa avaliação de LGPD.

**O que estava errado e foi corrigido nesta rodada:**

1. **Termos e política não existiam** — as páginas diziam "texto pendente" com usuários reais
   dentro. Agora existem por extenso. Quem aceitou a versão vazia de setembro vai precisar aceitar
   a nova para continuar (modal obrigatório, com "Sair da conta" como alternativa real) — o modal
   **liga sozinho quando os dados da empresa forem preenchidos**: pedir aceite de um texto com
   "razão social a preencher" seria pedir aceite de nada.
2. **Confirmação de e-mail sem saída.** Quem tentava entrar sem ter confirmado lia "reenviamos o
   link", mas nada era reenviado — e, com o link de 24h vencido, a conta ficava inacessível para
   sempre. Corrigido (`sendOnSignIn`).

**O que precisa de decisão ou trabalho, em ordem:**

| # | O quê | Por quê | Esforço |
|---|---|---|---|
| 1 | **Seus dados de empresa nos termos** (razão social, CNPJ, endereço, e-mail de privacidade, foro) | Os textos estão no ar com as lacunas marcadas em destaque. Sem canal de contato, o titular não tem como exercer direito. | Seu |
| 2 | ✅ **RESOLVIDO em 2026-11-19 (DESAFIOS 1.50).** **Registro de atividade guardava o dado da pessoa excluída** | A exclusão anonimiza a pessoa, mas o registro (que ninguém pode alterar) guarda a ficha inteira — nome, telefone, Pix. A anonimização é desfeita por ele. | M |
| 3 | ✅ **RESOLVIDO em 2026-11-19 (`registro_de_acesso`).** **Registros de acesso por 6 meses** (Marco Civil, art. 15) | Obrigação legal de provedor de aplicação com fins econômicos. Hoje o IP vive só enquanto a sessão existe. | P |
| 4 | **Avisar os clientes antes da virada para a VPS** | Os termos prometem aviso prévio de troca de fornecedor. A VPS troca Vercel, Neon e Blob por Oracle e Cloudflare. | P |
| 5 | **Custo fixo não entra na fila de pagamento** | Aluguel, salário fixo e contador não têm "pago neste mês". A fila de Contas a pagar mostra só custo de evento — justamente as contas mais certas do mês ficam de fora. | M |
| 6 | **Exportar a organização inteira** | Portabilidade (LGPD) e saída limpa do cliente. Hoje só há CSV por evento; cadastros não saem. | M |
| 7 | **Excluir a própria conta** e **sair de uma organização** | Hoje só por e-mail. Legalmente aceitável com canal ativo; como produto, é o fluxo que todo SaaS tem. | M |

Esforço: P = horas, M = um a dois dias, G = semana ou mais.

---

## 1. Mapa de fluxos

Cada fluxo, o estado dele e o que falta. ✅ completo · ⚠️ funciona com ressalva · ❌ não existe.

### Conta

| Fluxo | Estado | Observação |
|---|---|---|
| Cadastrar, com aceite de termos (versão e data gravadas pelo servidor) | ✅ | |
| Confirmar e-mail | ✅ | **Corrigido agora:** o link é reenviado ao tentar entrar. |
| Entrar, "manter conectado", esqueci a senha, redefinir | ✅ | Limite de tentativas por rota. |
| Trocar senha (com "sair dos outros aparelhos") | ✅ | |
| Trocar o próprio nome | ✅ | Entregue em 2026-11-18. |
| Aceitar versão nova dos termos | ✅ | **Novo nesta rodada.** |
| Trocar e-mail | ❌ | O e-mail é o login. Better Auth tem `changeEmail` com confirmação no endereço novo; precisa do fluxo e da tela. P1. |
| Excluir a própria conta | ❌ | Só pedindo por e-mail. Cuidado no desenho: dono único de organização com outros membros precisa passar a posse antes. P1. |
| Ver e encerrar sessões abertas | ⚠️ | Só indireto, trocando a senha. P2. |
| Verificação em duas etapas | ❌ | P2 — relevante quando houver dinheiro de cliente de porte. |

### Organização e equipe

| Fluxo | Estado | Observação |
|---|---|---|
| Criar, trocar, editar dados, logo, ajustes de tela | ✅ | Login ainda abre a primeira organização (dívida conhecida, ROADMAP item 2). |
| Convidar, cancelar convite, remover membro, mudar papel | ✅ | Remoção limpa as restrições de acesso (`lib/saida-da-equipe.ts`). |
| Acesso por evento (editor/leitor) | ✅ | |
| Excluir organização | ⚠️ | Funciona e apaga imagens. Falta oferecer **exportar tudo antes** — hoje a tela avisa que não tem desfazer, mas não oferece saída para os dados. |
| Membro sair por conta própria | ✅ | **Resolvido em 2026-11-19** (`lib/sair-da-organizacao.ts`). O dono continua sem sair — depende de transferir a posse. |
| Transferir posse / segundo dono | ❌ | **Risco de negócio:** se o único dono sair da empresa ou perder o e-mail, ninguém mais convida, remove ou exclui. Hoje só se resolve no banco, à mão. P1. |
| Reenviar convite | ✅ | **Resolvido em 2026-11-19**, no menu do convite pendente. |

### Evento e dinheiro

| Fluxo | Estado | Observação |
|---|---|---|
| Criar, editar, duplicar, arquivar | ✅ | |
| Excluir evento | ❌ | Só arquivar. Evento de teste ou criado por engano fica para sempre no arquivo. P2 (rascunho sem custo poderia ser excluível). |
| Custos, receitas, pagamento parcial, desfazer exclusão | ✅ | |
| Contas a pagar (evento e organização) | ⚠️ | **Custo fixo não entra** — ver seção 2.2. P1. |
| Receita recebida | ⚠️ | "Recebido" não tem data. Ingresso de plataforma que cai em D+30 não aparece como "a receber em tal dia". Sem isso não existe fluxo de caixa. P2 (depende de decisão de produto). |
| Ponto de equilíbrio, comparativo, mensal | ✅ | |
| Divulgação (cronograma) | ✅ | Sem versão de celular própria (dívida conhecida). |

### Cadastros e saídas

| Fluxo | Estado | Observação |
|---|---|---|
| Pessoas, categorias, locais, canais; cadastro rápido de dentro da tela | ✅ | |
| Excluir pessoa (apaga ou anonimiza) | ⚠️ | Correto na tabela; **desfeito pelo registro de atividade** — seção 3.2. |
| CSV por evento | ✅ | |
| Resumo em uma página | ✅ | |
| Exportar a organização inteira (cadastros, eventos, valores) | ❌ | P1 — portabilidade e confiança do cliente ("meus dados não ficam presos"). |

---

## 2. Modelo de dados

### O que está bom e deve ficar

- `organizacao_id` em toda tabela de dados, com RLS **forçado** e varrido por convenção — tabela
  nova nasce protegida.
- Dinheiro `bigint` em centavos; dia civil como `date`; instante como `timestamptz`.
- `CHECK` cobrindo o que o Zod cobre (tipos, percentuais, coerência de pagamento, intervalos).
- Exclusão com semântica pensada: `restrict` em categoria (protege histórico), `set null` em
  pessoa, `cascade` no que pertence ao evento.
- Índices por `(organizacao_id, …)` alinhados às consultas reais.
- Registro de atividade por gatilho, sem `UPDATE`/`DELETE` para a aplicação.

### 2.1 Referência entre organizações não é garantida no banco — ✅ resolvido em 2026-11-19

> Service conferindo pessoa e local, e chaves compostas em toda referência entre tabelas de
> dados (`constraints.sql`), com teste de isolamento. Em produção, vale depois do `db:migrate` no
> Neon. Detalhes e armadilhas: DESAFIOS.md 1.49. O texto abaixo é o diagnóstico original.

`custo_evento.pessoa_id` e `evento.local_id` são chaves estrangeiras simples, e o service **não
confere** se a pessoa ou o local são da mesma organização (categoria e canal são conferidos;
pessoa e local, não). O RLS também não pega: ele valida o `organizacao_id` da linha gravada, não o
da linha referenciada, e a checagem de chave estrangeira ignora RLS.

**Impacto real:** baixo para vazamento — o id é UUID aleatório, impossível de adivinhar, e a
leitura com RLS devolve vazio para a pessoa alheia. Mas é um defeito de integridade com um efeito
curioso: se a produtora A gravasse uma referência para uma pessoa da produtora B, B
provavelmente **não conseguiria mais excluir essa pessoa** — a cascata limparia a linha de A, e o
gatilho de auditoria tentaria anotar isso na organização A com a sessão de B, o que a policy
recusa (não reproduzido em teste; dedução do código). Ou seja, um pedido de exclusão da LGPD poderia ser bloqueado por outra produtora.

**Correção:** validar no service, como já é feito com categoria (P, imediato); e, como defesa no
banco, chave estrangeira composta `(organizacao_id, pessoa_id) → pessoa(organizacao_id, id)` e o
mesmo para local (M, migration). Vale estender o teste de isolamento para escrita cruzada de
referência.

### 2.2 Custo fixo não tem pagamento por mês — prioridade alta de produto

`custo_recorrente` descreve a regra ("aluguel, R$ 8.000, vence dia 10, desde março"), mas não
existe onde registrar que o aluguel **de novembro** foi pago. Por isso ele não aparece em Contas a
pagar, e o Mensal mostra o que deveria sair, não o que saiu.

**Modelo sugerido:** tabela `pagamento_recorrente (organizacao_id, custo_recorrente_id,
competencia date — sempre dia 1, valor_pago_centavos, data_pagamento, forma_pagamento)`, única
por `(custo_recorrente_id, competencia)`. A fila de Contas a pagar passa a juntar "custos de
evento pendentes" com "competências vencidas ou a vencer sem pagamento". Não muda nada do que já
existe — só acrescenta. Ler DESAFIOS.md 1.30 antes: o dinheiro novo precisa entrar nas mesmas
somas em todos os lugares (Mensal, Início, fila).

### 2.3 Receita sem data de recebimento — depende de decisão

`receita_evento` tem previsto e realizado, mas não **quando** o realizado entra no caixa. Para quem
vende por plataforma (repasse em D+30) isso é o fluxo de caixa. Decisão de produto antes de
modelar: se entrar, é `data_recebimento date` e uma fila "a receber" espelhando a de pagar.

### 2.4 Registro de atividade: crescimento e dado pessoal

Cada mudança grava a linha inteira (criação e exclusão) ou a diferença (alteração) em `jsonb`.
Duas consequências:

- **Cresce sem limite.** Uma produtora que edita 200 células por festa, toda semana, acumula
  dezenas de milhares de linhas por ano. Não é problema hoje; é quando a VPS tiver dez clientes.
  Política de retenção a definir (seção 4).
- **Guarda dado pessoal de quem foi excluído** — seção 3.2.

### 2.5 Pequenos, sem urgência

- **Colunas sem uso:** `evento.percentual_imposto` (decisão documentada), `custo_evento.comprovante_url`
  (sempre nula), `organization.logo` do Better Auth (a logo mora em `perfil_organizacao.logo_url`).
  Não atrapalham; não vale migration só para tirá-las.
- **Duas formas de enumeração:** `pgEnum` em status (evento, pagamento, post) e `text + CHECK` no
  resto. O `text + CHECK` é melhor (acrescentar valor não exige `ALTER TYPE`); manter o padrão
  daqui para frente, sem migrar os antigos.
- **Lixo que não se limpa:** sessões expiradas, linhas de `rate_limit` (chave com IP), convites
  vencidos e `verification` vencidas ficam para sempre. Uma limpeza diária resolve — na VPS cabe
  no mesmo cron do backup.
- **Convite duplicado:** nada impede dois convites pendentes para o mesmo e-mail na mesma
  organização. Índice único parcial `(organization_id, email) where status = 'pending'`.

---

## 3. LGPD

### 3.1 Quem é quem

| Dado | Papel do sistema | Papel da produtora |
|---|---|---|
| Conta de quem usa (nome, e-mail, acesso) | **Controlador** | — |
| Pessoas, compradores, eventos, valores, imagens, anotações | **Operador** | **Controladora** |

Esse desenho está nos termos (seções "Os dados que você coloca" e "Como tratamos esses dados em
seu nome") e na política. É o que tira do sistema a responsabilidade pela base legal de cada DJ
cadastrado, e a põe em quem decide cadastrá-lo — mas obriga o sistema a cumprir o papel de
operador (art. 39): seguir o uso do cliente, segurança, aviso de incidente, apagar no fim.

### 3.2 O achado principal: a anonimização é desfeita pelo registro de atividade

A especificação (seção 5) exige que excluir pessoa **remova ou anonimize**, e o service faz isso
direito. Mas o gatilho de auditoria gravou, no momento do cadastro, a ficha inteira em
`registro_de_alteracao.depois` — nome, telefone, e-mail, Instagram, chave Pix, observações. E na
anonimização grava de novo o **antes**, com tudo. Esse registro não pode ser alterado nem
apagado pela aplicação, por desenho. Resultado: a pessoa "excluída" continua inteira no banco,
visível para o dono na tela de atividade.

**Correção proposta (M):** ao excluir ou anonimizar uma pessoa, uma função do banco com
privilégio próprio (`security definer`, a única exceção ao "só acrescenta") reescreve os
registros daquela pessoa trocando os campos pessoais por `"(anonimizado)"` — mantém o fato
("Fulano alterou a pessoa X em tal dia"), apaga o conteúdo. Mesma coisa para o nome do comprador
em vendas externas quando a receita é excluída. Teste de integração cobrindo.

Enquanto isso não for feito, a política de privacidade está correta (diz que o registro guarda o
conteúdo antes e depois, enquanto a organização existir), mas o espírito da exclusão não se
cumpre.

### 3.3 Checklist

| Requisito | Estado | O que falta |
|---|---|---|
| Termos e política publicados, com aceite versionado (art. 8º e 9º) | ✅ agora | Dados da empresa; revisão jurídica. |
| Novo aceite quando o texto muda | ✅ agora | Liga quando os dados da empresa estiverem preenchidos. |
| Canal para o titular / encarregado (art. 41) | ⚠️ | **Criar o e-mail** (ex.: privacidade@seudominio). Agente de pequeno porte é dispensado de nomear encarregado (Resolução CD/ANPD nº 2/2022), mas não de ter o canal. |
| Minimização (art. 6º, III) | ✅ | Sem CPF, RG, foto de pessoa. Chave Pix (que muitas vezes é o CPF) e observações da pessoa ganharam ajuda no campo em 2026-11-19. |
| Proibição de dado sensível nos campos livres | ✅ nos termos | Observações e descrição de custo são texto livre; o termo proíbe, a tela não avisa. P2: ajuda nos campos de observação. |
| Direitos do titular (art. 18) | ⚠️ | Correção: nome em tela, e-mail não. Acesso, cópia e exclusão: por e-mail, prazo de 15 dias (art. 19). Exportação completa e exclusão de conta em tela: P1. |
| Exclusão de pessoa | ⚠️ | Seção 3.2. |
| Segurança (art. 46) | ✅ | Isolamento no banco, senha com hash, HTTPS, limite de tentativas, papéis, acesso por evento, backup cifrado (na VPS). **Pendente:** trocar a senha do `neondb_owner` que apareceu em conversa (CLAUDE.md). |
| Registros de acesso por 6 meses (Marco Civil, art. 15) | ❌ | Tabela de registro de entrada (usuário, IP, data/hora) gravada no gancho de sessão, apagada aos 6 meses. P. |
| Incidentes (art. 48; Resolução CD/ANPD nº 15/2024: comunicar em 3 dias úteis) | ⚠️ | Compromisso escrito na política. Falta um roteiro de uma página: quem decide, como avisar produtora e ANPD. |
| Transferência internacional (art. 33) | ⚠️ | Resend é EUA (e-mail), Vercel e Neon são empresas americanas com servidor em SP. Na VPS: escolher **região São Paulo ou Vinhedo** na Oracle; conferir onde o R2 guarda (até onde se sabe, não há região no Brasil — o bucket fica fora). Declarado na política. |
| Fornecedores listados e aviso de troca | ✅ / ⚠️ | Lista em `lib/termos.ts` (`FORNECEDORES`). **Na virada para a VPS:** atualizar a lista, subir a versão, avisar os clientes antes. Entrou como passo na Fase D do DEPLOY-VPS.md. |
| Cookies (guia da ANPD, 2022) | ✅ | Só sessão (necessário), preferências e tema (funcionais, locais). Sem banner necessário; tudo declarado na política. |
| Registro das operações de tratamento (art. 37) | ⚠️ | As tabelas de "Que dados tratamos" e "Para que" da política, mais a seção 3.1 daqui, são a base. Formalizar num documento interno. |
| Retenção definida | ⚠️ | Declarada na política. Falta: limpeza automática (seção 2.5) e prazo do registro de atividade (seção 4). |
| Menores | ✅ | 18+ nos termos; produtora proibida de cadastrar menores. |
| Sentry (quando ligar) | — | Entra na lista de fornecedores e na política **antes** de ligar. A configuração atual não manda dado pessoal por padrão. |

---

## 4. O que preciso de você

1. **Dados da empresa** para os termos — em `src/lib/termos.ts`, objeto `RESPONSAVEL`: razão
   social, CNPJ, endereço, e-mail de privacidade e cidade do foro. Enquanto vazios, as páginas
   mostram as lacunas em destaque (de propósito: texto legal com dado inventado é pior).
2. **Criar o e-mail de privacidade** e decidir quem lê.
3. **Revisão por advogado** dos dois textos. Estão escritos para o que o sistema faz hoje;
   o advogado ajusta a forma, não deveria precisar mudar os fatos.
4. **Prazo do registro de atividade:** sugiro guardar enquanto a organização existir (como
   está) **e** fazer a anonimização da seção 3.2 — o registro perde o dado pessoal, mantém o
   valor de prestação de contas. Alternativa: apagar entradas com mais de 5 anos.
5. **Ordem de execução.** Sugestão: itens 2 e 3 da tabela do resumo (anonimização no registro e
   registros de acesso) antes do próximo cliente; item 4 junto da virada da VPS; 5, 6 e 7 como a
   próxima rodada de produto.

---

## 5. O que foi feito nesta rodada

- `/termos` e `/privacidade` escritos por extenso (`components/legal/`), com resumo, índice, e os
  dados variáveis (responsável, fornecedores) em `lib/termos.ts`. Versão `2026-11-19`.
- Modal obrigatório de aceite da versão nova (`organizacao/aceite-dos-termos.tsx`), montado pela
  casca antes das primeiras perguntas. Versão e data carimbadas pelo servidor
  (gancho `user.update` em `lib/auth.ts`); o navegador não consegue forjar a data (testado).
  Fica desligado até `RESPONSAVEL` estar completo (`TERMOS_COMPLETOS`). **Ao preencher, suba
  `VERSAO_DOS_TERMOS`** — quem se cadastrou no meio aceitou a versão com lacunas.
- Reenvio do link de confirmação ao tentar entrar sem ter confirmado (`sendOnSignIn`).
