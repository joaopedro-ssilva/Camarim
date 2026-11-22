# Modelagem do banco — estado, o que está bom e o que melhorar

> Revisão de 2026-11-19, feita contra o banco migrado (migrations até a 0015, mais `rls.sql`,
> `acesso.sql`, `constraints.sql` e `auditoria.sql`). Complementa a seção 2 de
> `REVISAO-DE-FLUXOS-E-LGPD.md`.

> **Atualização de 2026-11-22:** os itens **3.1, 3.2, 3.4 e 3.6 foram feitos** (migrations 0016,
> 0017 e 0019) e o Estoque entrou (0018). Continuam abertos o 3.3 e o 3.5. No 3.1, a situação e a
> data de quitação seguiram na linha do custo: num custo percentual, a soma não diz se quitou. O
> valor pago, a forma e o comprovante viraram resumo do livro, mantido por gatilho.

## 1. O que existe

**23 tabelas.** Oito são do Better Auth (`user`, `session`, `account`, `verification`,
`organization`, `member`, `invitation`, `rate_limit`) e uma é de obrigação legal
(`registro_de_acesso`). As outras catorze são da produtora e têm `organizacao_id`:

| Grupo | Tabelas |
|---|---|
| Organização | `perfil_organizacao` (fuso, logo, oito ajustes de tela) |
| Cadastros globais | `pessoa`, `categoria`, `local`, `canal_post` |
| Evento e dinheiro | `evento`, `custo_evento`, `receita_evento`, `custo_recorrente` |
| Divulgação | `campanha`, `post_planejado` |
| Acesso e rastro | `acesso_a_evento`, `membro_restrito`, `registro_de_alteracao` |

```
organization ─┬─ perfil_organizacao (1:1)
              ├─ pessoa · categoria · local · canal_post        (cadastros, reusados)
              ├─ evento ─┬─ custo_evento ──→ categoria, pessoa
              │          ├─ receita_evento ─→ categoria, canal_post
              │          └─ campanha ─ post_planejado ─→ canal_post
              ├─ custo_recorrente ──→ categoria
              └─ registro_de_alteracao (escrito pelo banco)
```

## 2. Por que está bom

Em ordem do que mais protege o produto:

1. **Isolamento em três camadas, e o banco é uma delas.** Toda tabela de dados tem
   `organizacao_id`; o RLS é ligado e FORÇADO por convenção (a varredura acha a coluna, ninguém
   mantém lista); a aplicação conecta com um papel que não é dono nem tem `BYPASSRLS`. Desde
   hoje, toda referência entre tabelas é por chave composta `(coluna, organizacao_id)`: o banco
   recusa um custo que aponte para a pessoa de outra produtora. Bug de aplicação não vaza dado.
2. **Dinheiro é inteiro, sempre.** `bigint` com sufixo `_centavos`, sem exceção. Não existe
   arredondamento escondido em lugar nenhum.
3. **Valor derivado não é guardado.** Saldo em aberto, "Parcial", totais, margem e ponto de
   equilíbrio são calculados pelas mesmas funções puras no servidor e no cliente. Não há dois
   números para discordar.
4. **Uma fonte por fato.** Venda externa é receita com comprador (não tabela à parte, DESAFIOS
   1.30); DJ, promoter e fornecedor são `pessoa` com `tipos`; local é cadastro, não texto solto.
   Cada real mora num lugar só.
5. **O banco guarda as regras que não podem falhar.** Os CHECKs cobrem pagamento coerente com o
   status, valor pago não negativo, percentual válido, intervalo de datas, dia de vencimento e
   tipos de pessoa. Um bug de tela não grava "pago" sem data.
6. **Dia civil é `date`, instante é `timestamptz`.** A festa que vira a madrugada conta no dia
   em que começou, e o fuso é da organização, não do servidor.
7. **Rastro que ninguém apaga.** O registro de atividade é escrito por gatilho, na mesma
   transação, só por acréscimo — e desde hoje anonimiza o dado pessoal de quem foi excluído.
8. **Migração versionada e SQL idempotente.** `db:migrate` roda duas vezes sem efeito colateral;
   o CI aplica tudo do zero a cada push.

## 3. O que melhorar para não virar legado

Em ordem de recomendação. **Nenhum item é urgente**; todos ficam mais caros com o tempo.

### 3.1 Antes do próximo item de dinheiro: uma tabela de pagamento — **recomendo fazer**

Hoje o pagamento mora DENTRO da linha de custo (`valor_pago_centavos`, `data_pagamento`,
`forma_pagamento`, `comprovante_*`). Isso aguenta um pagamento por custo. Não aguenta:

- **dois pagamentos parciais** em datas e formas diferentes (metade no Pix na terça, metade em
  dinheiro na festa): o segundo sobrescreve a data e a forma do primeiro;
- **o próximo item do roadmap**, custo fixo pago mês a mês, que hoje seria uma tabela
  `pagamento_recorrente` com as mesmas colunas copiadas. Duas tabelas com o mesmo conceito são
  o começo do espaguete: a fila de Contas a pagar precisaria juntar as duas, e cada regra nova
  de pagamento seria escrita duas vezes.

**Proposta:** uma tabela `pagamento` (valor, dia, forma, comprovante), ligada a `custo_evento`
OU a uma competência de `custo_recorrente` (CHECK de exatamente um dos dois). O valor pago e o
status passam a ser DERIVADOS da soma, como o saldo já é. Migration que move dado — ler
DESAFIOS 1.28 antes. Tamanho M, e é o desenho que deixa o item "custo fixo por mês" pequeno.

### 3.2 Colunas mortas — **recomendo remover**

- `custo_evento.comprovante_url`: sempre nula (0 linhas usam). Upload de comprovante está fora
  do escopo; se voltar, volta pela tabela de pagamento do item 3.1.
- `evento.percentual_imposto` e o CHECK `evento_imposto_valido`: nada lê nem escreve desde
  2026-11-12, e a decisão já diz que, se o imposto voltar, volta **por receita**, não por
  evento. Hoje 6 eventos do banco local têm valor. Exportar para um CSV antes e remover.

Coluna morta não quebra nada, mas engana: quem lê o schema acha que o imposto existe.

### 3.3 Dois jeitos de fazer "lista fechada"

Cinco colunas usam `enum` do Postgres (`status_evento`, `status_pagamento`, `tipo_valor`,
`natureza_categoria`, `status_post`). As mais novas usam `text` + CHECK (`uso`, `tipo` do canal,
`forma_pagamento`, `tipos` da pessoa, `papel`). O `enum` é pior para evoluir: dá para acrescentar
valor, mas não renomear nem remover sem recriar o tipo. **Convenção daqui em diante: `text` +
CHECK.** As cinco antigas migram quando alguém precisar mexer nelas, não antes.

### 3.4 Percentual em dois formatos

O código trabalha em pontos-base inteiros (10% = 1000), mas as colunas são `numeric(5,2)`
(`custo_evento.percentual`, `canal_post.percentual_taxa`) e viram bps na fronteira
(`bpsDePercentual`). Funciona, e a conversão está num lugar só — mas é uma tradução que todo
repository novo precisa lembrar. Trocar por `integer` com sufixo `_bps` deixa o banco igual ao
código, como já é com `_centavos`. Tamanho P, migration simples (× 100).

### 3.5 Nome que mente: `canal_post`

A tabela nasceu na fase 9 (canais de POST da divulgação) e hoje também é **canal de venda**,
com taxa, e `receita_evento.canal_id` aponta para ela. O módulo já se chama `canais`. Renomear
para `canal` é barato no Postgres, **mas tem que ser à mão**: o `db:generate` escreveria DROP e
CREATE e apagaria os dados (DESAFIOS 1.28).

### 3.6 Três índices que faltam

Chave estrangeira com `on delete set null` sem índice faz o Postgres varrer a tabela filha
inteira a cada exclusão do pai:

- `custo_evento (pessoa_id)` — excluir pessoa;
- `receita_evento (canal_id)` — excluir canal, e a soma "recebido por canal" do Mensal;
- `post_planejado (canal_id)` — excluir canal.

Hoje é invisível (tabelas pequenas). Com algumas produtoras grandes, deixa de ser.

### 3.7 Para ficar de olho, sem ação agora

- **`registro_de_alteracao` cresce sem limite.** Uma linha por mudança; uma produtora ativa
  escreve dezenas de milhares por ano. O índice aguenta bem. Quando passar de alguns milhões de
  linhas, particionar por mês ou definir prazo de guarda (a decisão de retenção já está na sua
  parte do roadmap).
- **Duas convenções de "desativar"**: cadastros usam `ativo boolean`, evento usa
  `arquivado_em timestamptz`. As duas funcionam e a diferença tem razão de ser (o evento quer
  saber quando). Só não crie uma terceira.
- **`member` e `invitation` sem RLS**, por serem do Better Auth. É exceção documentada, coberta
  pelo teste de isolamento; o risco é alguém ler `member` num lugar novo e esquecer o `where`.

## 4. Ordem sugerida

1. **3.1 (tabela de pagamento)**, junto com o item "custo fixo por mês" do roadmap — é o que
   evita a primeira duplicação de conceito.
2. **3.2, 3.6 e 3.4** numa migration só de limpeza (P).
3. **3.5**, quando alguém for mexer em canais.
4. **3.3**, oportunista.
