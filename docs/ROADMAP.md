# Roadmap

O que foi decidido fazer e **ainda não começou**. Cada item diz por que existe, o desenho
escolhido e o que precisa estar pronto antes. O que já foi entregue mora na seção 9 do
`CLAUDE.md`; o que foi descartado, em `DESAFIOS.md`.

---

## 1. Interface: próximas melhorias

As doze da revisão de front (DESAFIOS.md 1.47) foram entregues em 2026-11-18 — preferências
lembradas, abas com indicação de rolagem, seletor de organização no celular, descrição grudada,
"Salvando/Salvo", desfazer, `/` e Ctrl+K, densidade compacta, listas longas em lotes, landing
animando na rolagem, colunas do Comparativo e a auditoria no CI. O que ficou difícil e o que se
decidiu está em DESAFIOS.md 1.48.

**Notadas no caminho**, nenhuma quebrada hoje. Em ordem de retorno sobre esforço.

### Primeiro

1. **"Desfazer" nas outras exclusões.** Hoje vale nas grades de custos e receitas e nas vendas
   externas (`grades/exclusao-adiada.ts`). Cadastros, posts da divulgação e custos fixos ainda
   excluem na hora — os cadastros com diálogo de confirmação. A peça já é genérica: recebe a chave
   de cache, a URL e como descrever a linha.
2. **Login abre a última organização usada**, não a primeira. A dívida já está no CLAUDE.md;
   ficou mais visível com o seletor no celular, onde quem tem duas produtoras troca toda vez.
3. **Mensagem clara para "muitas tentativas de entrar".** A auditoria esbarrou no limite de
   login do Better Auth. Confirmar o que a tela de Entrar mostra nesse caso e escrever "Muitas
   tentativas. Espere um minuto e tente de novo." em vez de um erro genérico.
4. **"Salvando…" fora das grades.** O indicador vale nas duas grades; o formulário do evento,
   o cronograma e os cadastros também gravam por trás. Um indicador só, na casca, cobriria tudo
   com o mesmo `useIsMutating`.

### Depois

5. **Ctrl+K com mais alvos**: pessoas, categorias e locais pelo nome, e ações ("Marcar como pago
   o cachê do DJ…"). Hoje são destinos, eventos e "Criar evento".
6. **Densidade compacta também nas tabelas de leitura** (Eventos em Tabela, Comparativo).
7. **Contas a pagar em lotes** quando a fila passar de ~120 contas, como Eventos e Comparativo.
8. **CI mais barato**: a auditoria de layout leva ~10 minutos. Rodá-la só em pull request e na
   `main`, e com cache do build do Next entre execuções.
9. **Ações de linha em tablet**: no toque elas ficam sempre visíveis (DESAFIOS.md 1.47), o que
   está certo, mas a linha fica carregada. Um botão "⋯" por linha, só no toque, abriria as três.

### Quando der

10. **Seletor de organização no celular com a logo grande** e o papel da pessoa em cada conta.
11. **Teste de toque no CI**: a auditoria roda com mouse; uma passada com emulação de toque
    (`setTouchEmulationEnabled`, DESAFIOS.md 1.48) pegaria regressão do `hover: none`.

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
