# Roadmap

O que foi decidido fazer e **ainda não começou**. Cada item diz por que existe, o desenho
escolhido e o que precisa estar pronto antes. O que já foi entregue mora na seção 9 do
`CLAUDE.md`; o que foi descartado, em `DESAFIOS.md`.

---

## 1. Interface: melhorias e qualidade de vida

**Levantadas na revisão de front de 2026-11-17** (DESAFIOS.md 1.47). O que era bug foi corrigido
na hora; aqui fica o que é melhoria — nada disto está quebrado hoje. Em ordem de retorno sobre
esforço.

### Primeiro

1. **A auditoria de layout no repositório e no CI.** A revisão usou um script (CDP) que, em
   sete larguras de 390 a 1920px, mede texto sobreposto, texto cortado sem reticências,
   rolagem lateral, conteúdo fora da janela e linha de tabela com número de colunas diferente
   do cabeçalho — e repete com o mouse sobre cada linha de grade, que é onde o bug do print
   morava. Vira `npm run auditar:layout` contra o build, e o CI roda. Foi ele que achou o
   rodapé de receitas criando uma coluna fantasma, que nenhuma captura de tela mostraria.
2. **Seletor de organização abaixo de 1024px.** Hoje ele mora só na barra lateral; no celular
   e no tablet não há como trocar de produtora. Entra no menu "Mais" da barra de baixo.
3. **Lembrar a visualização de cada pessoa**: Cartaz ou Tabela, Pastas ou Lista, filtro de
   Contas a pagar. Conveniência por navegador, em `localStorage` — não é dado de ninguém além
   de quem olha.
4. **Desfazer ao excluir uma linha.** Hoje a exclusão é imediata. Um aviso com "Desfazer" por
   seis segundos, com a exclusão só no fim, tira o medo do clique e dispensa diálogo de
   confirmação.

### Depois

5. **Abas do evento em tela estreita.** A fila de seis abas rola de lado e, com a última ativa,
   a primeira some sem pista. Degradê nas bordas indicando que há mais, e rolar a aba ativa
   para a vista ao trocar.
6. **Descrição grudada na grade que rola de lado.** Com todas as colunas ligadas (orçamento e
   Pessoa), a grade de custos passa de 80rem e rola num notebook de 1366px; a coluna da
   descrição fixa à esquerda mantém a linha legível.
7. **Busca rápida**: `/` foca a busca da tela; `Ctrl+K` abre uma paleta para ir a qualquer
   evento ou cadastro pelo nome. Cabe no `useAtalho` (CLAUDE.md seção 8).
8. **"Salvando…" e "Salvo" visíveis na grade.** A edição é otimista e não mostra nada; um
   indicador discreto no cabeçalho da grade responde "isso foi?" sem spinner.
9. **Listas longas.** Uma produtora com 300 eventos terá a lista de Eventos e o Comparativo
   pesados. Virtualizar a partir de ~150 linhas.

### Quando der

10. **Landing: animar ao entrar na tela.** As barras e o aviso animam uma vez no carregamento;
    com `animation-timeline: view()` (CSS puro, sem JavaScript) elas animam quando a pessoa
    chega na dobra. E `content-visibility: auto` nas dobras de baixo, para o navegador não
    desenhar o que ninguém vê ainda.
11. **Comparativo com colunas escolhidas.** Abaixo de 64rem de conteúdo, margem, pagantes e
    ticket saem para o nome caber; quem precisa delas num notebook menor poderia escolher.
12. **Densidade compacta opcional na grade** (linhas de 36px em vez de 44px), para quem lança
    festa de 60 custos.

---

## Arquivo — mais adiante, sem data

Desenhado e registrado para que ninguém comece pelo atalho, mas **não é requisito** e não entra
na fila de trabalho. Volta para cima quando o dono do produto decidir.

### Evento em colaboração entre produtoras

**Pedido do dono do produto (2026-11-12).** Duas produtoras fazem uma festa juntas, e as duas
precisam ver e editar o mesmo evento — custos, receitas, divulgação — cada uma dentro da própria
conta. Foi escolhida a opção **A, evento compartilhado de verdade**, contra a opção B (convidar
a outra produtora como membro restrito da organização dona). Entra depois da auditoria e do
envio de e-mail, e não antes.

**Está fora do escopo da especificação** ("acesso de usuário externo" e "rateio"). A decisão de
fazer é do dono do produto; este item registra o desenho para que ninguém o comece pelo atalho.

#### Por que é a maior mudança do sistema

Todo o isolamento se apoia numa regra: **cada linha pertence a exatamente uma organização**. O
RLS (`rls.sql`) compara `organizacao_id` com a organização da transação, e a varredura por
convenção protege tabela nova sem ninguém lembrar. Um evento de duas produtoras quebra essa
regra no lugar mais sensível — o dinheiro —, e a forma errada de fazer é "afrouxar a policy".

#### O desenho

1. **O evento continua tendo UMA organização dona.** `evento.organizacao_id` não muda de
   sentido. A dona é quem criou; ela convida a parceira.
2. **Uma tabela de participação**, `evento_participante (evento_id, organizacao_id, papel,
   aceito_em, convidado_por)`, com `papel` em `editor | leitor` e o aceite explícito da
   parceira. Convite sem aceite não dá acesso a nada.
3. **As policies ganham UM caminho a mais, e só nas tabelas do evento** (`evento`,
   `custo_evento`, `receita_evento`, `campanha`, `post_planejado`): a linha é visível se é da
   organização da transação **ou** se o `evento_id` dela tem participação aceita dessa
   organização. A varredura genérica continua valendo para todo o resto; estas cinco passam a
   ter policy própria, como já acontece com `registro_de_alteracao`.
   - Leitura e escrita em policies **separadas**: `leitor` lê, só `editor` escreve.
   - A consulta da participação vira uma função `security definer` estável e indexada, para a
     policy não virar subconsulta lenta em toda linha.
4. **Cadastros não se compartilham.** Categoria, pessoa, canal e local continuam de cada
   organização. É aqui que mora o problema mais sutil: o custo da dona aponta para uma
   categoria que a parceira não enxerga. Saída: a linha de custo carrega o **nome** da
   categoria e da pessoa no momento em que é lida pela parceira (join pela função `security
   definer`, que devolve só o nome, nunca a linha do cadastro), e a parceira não pode trocar a
   categoria de um custo da dona — só lançar custos novos com as categorias DELA. Cada custo
   passa a dizer de que organização é.
5. **Os números de cada produtora continuam dela.** Início, comparativo, mensal e CSV de uma
   organização somam o evento em colaboração? Decisão em aberto, e tem de ser tomada antes do
   código: somar inteiro duplica o resultado entre as duas contas; somar só a parte exige um
   percentual de divisão por evento, que é o "rateio" que a especificação deixou de fora.
6. **A auditoria já cobre o caso.** O gatilho grava `organizacao_id` da LINHA, e o autor vem de
   `app.usuario_id`. Para a dona ver o que a parceira fez, o registro ganha
   `organizacao_autora_id` — quem agiu pode ser de outra conta — e a tela mostra "Ana, da
   Produtora X".

#### O que tem de existir antes

- **Envio de e-mail** (Resend com domínio verificado): o convite da parceira é um link.
- **O teste de isolamento estendido**: um cenário C, parceira de A num evento só, e as provas
  de que C enxerga aquele evento e **nada mais** de A — nem outro evento, nem os cadastros, nem
  o registro de atividade fora daquele evento.
- **Branch do Neon** para aplicar as policies novas antes de produção (CLAUDE.md seção 10).

#### O que NÃO fazer

- Não copiar o evento para a outra organização e "sincronizar". Duas cópias do mesmo dinheiro
  divergem, e é exatamente a classe de bug que DESAFIOS.md 1.30 descreve.
- Não fazer a parceira virar `member` da organização dona. Isso é a opção B, e dá a ela todos
  os eventos e cadastros, não um.
- Não usar `semEscopo` para ler o evento compartilhado. O RLS tem de ser a regra, não a exceção.
