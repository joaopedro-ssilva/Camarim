# Roadmap

O que falta fazer, em três partes:

1. **Sua parte** — o que só o dono do produto pode fazer: dados da empresa, contas, VPS,
   decisões de produto.
2. **A fazer (código)** — a fila de trabalho, em ordem de prioridade.
3. **Arquivo** — features grandes, desenhadas e guardadas, que não entram na fila sem decisão.

O que já foi entregue mora na seção 9 do `CLAUDE.md`; o que foi descartado, em `DESAFIOS.md`. A
origem de cada item está entre parênteses: **[R]** é a revisão de fluxos, banco e LGPD
(`REVISAO-DE-FLUXOS-E-LGPD.md`), **[F]** a revisão de front (DESAFIOS.md 1.47–1.48), **[A]** a
auditoria de produto (`AUDITORIA-DE-PRODUTO.md`).

Marcadores: **(P)** horas · **(M)** um a dois dias · **(G)** semana ou mais · **[migration]** muda o
banco — em produção, migration no Neon PRIMEIRO, push depois (CLAUDE.md seção 9).

---

## 1. Sua parte

### 1.1 Antes do próximo cliente

- [ ] **Trocar a senha do `neondb_owner`** no painel do Neon e atualizar o `.env.neon.local`. Ela
      apareceu numa conversa de desenvolvimento.
- [x] **Autorizar o `db:migrate` no Neon** das chaves compostas. Rodado em 2026-11-19, sem
      nenhuma referência cruzada barrando.
- [ ] **Preencher os dados da empresa** em `src/lib/termos.ts`, objeto `RESPONSAVEL`: razão social,
      CNPJ, endereço, e-mail de privacidade e cidade do foro. **E subir `VERSAO_DOS_TERMOS`** no
      mesmo commit. Isso tira as lacunas das páginas e liga o modal que pede o aceite a quem já tem
      conta. [R]
- [ ] **Criar o e-mail de privacidade** (ex.: `privacidade@seudominio`) e decidir quem lê. É o canal
      do titular que a LGPD exige; os termos e a política já apontam para ele. [R]
- [ ] **Revisão dos termos e da política por um advogado.** Estão escritos a partir do que o código
      faz; o advogado ajusta a forma. [R]
- [ ] **Prazo do registro de atividade.** A anonimização de quem foi excluído já está feita
      (item 2.1). Falta decidir: guardar enquanto a organização existir (como hoje) ou apagar o
      que tiver mais de 5 anos. [R]

### 1.2 A VPS — passo a passo em `DEPLOY-VPS.md`, seções 3 e 6

- [ ] **Escolher o domínio** do sistema.
- [ ] **Liberar as portas 80 e 443** na VPS (o "outro sistema" sai antes, ou vai para trás do Caddy).
- [ ] **Instalar o Docker** e abrir as portas **nos dois firewalls** da Oracle (painel e iptables).
- [ ] **Apontar o DNS** para a VPS (nuvem cinza, se for Cloudflare).
- [ ] **Criar os dois buckets do R2** (imagens público, backups privado) e um token para cada.
- [ ] **Gerar a chave do backup** (`age-keygen`) na sua máquina e guardar a privada fora da VPS.
- [ ] **Preencher o `.env.vps`** na VPS.
- [ ] **Decidir: você roda os comandos ou me dá acesso SSH.**
- [ ] **Região da Oracle**: São Paulo ou Vinhedo, para o dado ficar no Brasil (política de privacidade,
      transferência internacional). [R]
- [ ] **Avisar os clientes antes da virada.** Os termos prometem aviso prévio de troca de fornecedor.
      Junto: trocar `FORNECEDORES` em `src/lib/termos.ts` e subir a versão (DEPLOY-VPS Fase D,
      passo 0). [R]

### 1.3 Decisões de produto em aberto

- [x] **Receita com data de recebimento**: sim, entregue em 2026-11-22. [R]
- [x] **Excluir evento**: sim, em dois passos. Arquiva primeiro; na área de arquivados, o dono
      exclui digitando o nome. Decidido e entregue em 2026-11-22. [R]
- [ ] **Sentry**: ligar? Se sim, entra na lista de fornecedores e na política **antes**. [R]
- [ ] **Deploy automático na VPS** a cada push (o Actions entra por SSH)? Hoje seria manual.
- [ ] **Preço, planos e freemium**: análise e recomendação em `FREEMIUM.md`. Falta aprovar o limite
      (3 festas em 90 dias), os 30 dias liberados, o preço e quando abrir.
- [x] **Tabela de pagamento**: sim, entregue em 2026-11-22 (migration 0019).
- [ ] **Estoque semi-aprovado** (2026-11-22): aprovação final só depois da prática com o Daniel.
      As decisões a conferir estão em `ESTOQUE.md`, seção 3.
- [ ] **Percentual com base escolhida**: incidir sobre toda a receita, só ingresso ou um canal.
      Comissão de 10% sobre R$ 10.000 de ingresso, numa festa com R$ 20.000 de bar, sai R$ 3.000 em
      vez de R$ 1.000. **Adiado pelo dono do produto em 2026-11-22 ("depois vemos").** Antes de
      fazer, perguntar ao Daniel como ele paga promoter: se for valor fixo, "Valor fixo" já resolve.
- [ ] **Dividir o resultado entre sócios** no resumo: encosta em "rateio", que a especificação
      deixou de fora. Decidir se entra.
- [ ] **Verificação em duas etapas**: quando entra? Hoje a recomendação é esperar um cliente de porte.

### 1.4 Para subir a rodada de pagamentos (2026-11-22)

No ar desde 2026-11-22, com o conserto do Duplicar evento.

- [x] **Backup do Neon** (`backup-neon-antes-da-0019-2026-11-22-1714.dump`) e **migrations 0019 e
      0020 no Neon, antes do push.** 83 custos, R$ 64.578,00 pagos, iguais antes e depois.
- [x] **Push** e versão conferida em `/api/saude` (`694ddec`).
- [ ] **Limpeza, sem urgência:** a ponte não faz mais nada com o código novo no ar. Tirar a `ponte_pagamento_antigo` de `constraints.sql`, com
      `drop trigger` e `drop function`, e rodar `db:migrate` de novo.

---

## 2. A fazer (código)

### 2.1 Antes do próximo cliente — LGPD e integridade

- [x] **Pessoa e local da mesma organização.** O service conferia categoria e canal, mas não pessoa
      (custo) nem local (evento): dava para gravar o id de outra produtora. Entregue em
      2026-11-19, com teste de isolamento. [R] (P)
- [x] **Chave estrangeira composta** `(coluna, organizacao_id)` em TODA referência entre tabelas
      de dados (pessoa, local, categoria, canal, evento, campanha), como defesa no banco do item
      acima. Entregue em 2026-11-19 em `constraints.sql`, e aplicada no Neon no mesmo dia.
      DESAFIOS.md 1.49. [R] (M)
- [x] **Anonimizar o registro de atividade ao excluir pessoa** — também a pessoa com custo, que é
      anonimizada em vez de apagada, e o comprador de venda externa excluída. Gatilho
      `zz_anonimizar` em `auditoria.sql`, com teste de integração. Entregue em 2026-11-19.
      DESAFIOS.md 1.50. [R] (M)
- [x] **Registros de acesso por 6 meses** (Marco Civil, art. 15): `registro_de_acesso`, migration
      0015, gravado no gancho de sessão e apagado aos 6 meses. A política diz o prazo. Entregue
      em 2026-11-19. [R] (P)
- [x] **Ajuda nos campos de dado pessoal**: na chave Pix, "prefira e-mail ou chave aleatória" (a
      chave costuma ser o CPF); nas observações, "não anote documento nem dado sensível".
      Entregue em 2026-11-19. [R] (P)

### 2.2 Próxima rodada de produto

- [x] **Livro de pagamentos**: vários pagamentos por conta, com data e forma. Migration 0019.
      Entregue em 2026-11-22. (M)
- [x] **Custo fixo com pagamento por mês, na fila de Contas.** Pagar em parte, quitar, dispensar um
      mês e reabrir. A cobrança começa no mês do cadastro. Entregue em 2026-11-22. [R] (M)
- [x] **Exportar a organização inteira**: .zip com uma planilha por assunto e um `dados.json`
      (centavos exatos), em Configurações → Segurança e dados. Só o dono. Entregue em
      2026-11-19. [R] (M)
- [x] **Excluir a organização oferece exportar antes**, no modal da zona de perigo. Entregue em
      2026-11-19. [R] (P)
- [x] **Excluir a própria conta**, com a senha. Dono único com equipe é recusado (também pela
      API); sozinho numa organização, ela vai junto, com aviso pelo nome e oferta de exportar.
      `lib/exclusao-de-conta.ts`. Entregue em 2026-11-19. [R] (M)
- [x] **Sair de uma organização** (membro que não é dono), em Configurações. Entregue em
      2026-11-19; desde a mesma data, o dono também sai se houver outro dono. [R] (P)
- [x] **Transferir a posse**: "Tornar dono" no menu do membro e "Deixar de ser dono" para quem
      tem outro dono ao lado. Entregue em 2026-11-19. [R] (M)
- [x] **Trocar o próprio e-mail**: o endereço atual aprova, o novo confirma (`changeEmail` do
      Better Auth). Entregue em 2026-11-19; sem e-mail no ambiente, abre o "Em breve". [R] (M)
- [x] **Limpeza do banco** (`MODELAGEM-DO-BANCO.md` 3.2, 3.4 e 3.6): sem `comprovante_url` e
      `percentual_imposto`, percentual em bps inteiro, três índices. Migrations 0016 e 0017, em
      dois passos para não derrubar o código no ar. Entregue em 2026-11-22. [R] (P)
- [x] **Módulo de Estoque**: cadastro, livro de movimentos, folha da festa, aviso de mínimo.
      Migration 0018, `ESTOQUE.md`. Entregue em 2026-11-22. (G)
- [x] **Login abre a última organização usada**, não a primeira. Entregue em 2026-11-19. [F] (P)
- [x] **Mensagem clara para "muitas tentativas"** nas telas de entrada. Entregue em 2026-11-19.
      [F] (P)
- [x] **Receita com data de recebimento e fila "A receber"**, com aviso de atraso no Início.
      Migration 0020. Entregue em 2026-11-22. [R] (M)

### 2.2.1 Próxima rodada, saída das jornadas (`JORNADAS-DE-PRODUTOR.md`)

- [ ] **Percentual com base escolhida**: espera a decisão 1.3. (M) [migration]
- [ ] **Fluxo de caixa dos próximos 30 dias**, somando a pagar e a receber. (P)
- [ ] **Cancelamento com dinheiro**: o que já saiu segue no Mensal, com lista do que reembolsar. (M)
- [ ] **Parcelas agendadas** em custo e receita. (M) [migration]
- [ ] **Prazo e taxa por canal**, preenchendo a data e o custo sozinhos. (M) [migration]
- [ ] **Divisão entre sócios no resumo**: espera a decisão 1.3. (P)

### 2.3 Melhorias, sem urgência

- [x] **"Desfazer" nas outras exclusões**: cadastros, posts e custos fixos. Pessoa com custo segue
      com confirmação, porque apaga dado pessoal de vez. Entregue em 2026-11-22. [F] (M)
- [x] **"Salvando…" fora das grades**: um indicador só, na casca. Entregue em 2026-11-22. [F] (P)
- [x] **Reenviar convite** sem cancelar e convidar de novo. Entregue em 2026-11-19. [R] (P)
- [x] **Convite duplicado**: índice único parcial, na migration 0016. Entregue em 2026-11-22.
      [R] (P)
- [x] **Limpeza** de sessões expiradas, `rate_limit` e `verification`: a cada login, no mesmo
      gancho do registro de acesso (`lib/limpeza.ts`), sem cron. Convites vencidos ainda ficam.
      Entregue em 2026-11-19. [R] (P)
- [x] **Ver e encerrar sessões abertas** em Configurações → Sua conta. Entregue em 2026-11-22. [R] (M)
- [x] **Excluir evento**: área de arquivados, restaurar e excluir de vez. Entregue em 2026-11-22.
      [R] (P)
- [x] **Ctrl+K com mais alvos**: pessoas, categorias, locais e itens de estoque pelo nome. Entregue
      em 2026-11-22. [F] (M)
- [x] **Densidade compacta nas tabelas de leitura** (Eventos em Tabela, Comparativo, Estoque).
      Entregue em 2026-11-22. [F] (P)
- [x] **Contas a pagar em lotes** acima de 120 contas. Entregue em 2026-11-22. [F] (P)
- [x] **CI mais barato**: só em PR e na `main`, com cache do build. Entregue em 2026-11-22. [F] (P)
- [x] **Ações de linha em tablet**: um "⋯" por linha, só no toque. Entregue em 2026-11-22. [F] (M)
- [x] **Seletor de organização no celular com a logo grande** e o papel em cada conta. Entregue
      em 2026-11-22. [F] (P)
- [x] **Teste de toque no CI**, na auditoria de layout. Entregue em 2026-11-22. [F] (P)
- [x] **Configurações separada por categoria**: abas Organização, Equipe, Sua conta, e Dados e
      segurança. Entregue em 2026-11-22. (M)

### 2.4 Documentos internos

- [x] **Roteiro de incidente de segurança**: `ROTEIRO-DE-INCIDENTE.md`. Falta preencher os contatos
      e passar pelo advogado. Entregue em 2026-11-22. [R] (P)
- [x] **Registro das operações de tratamento** (LGPD, art. 37): `REGISTRO-DE-TRATAMENTO.md`. Falta o
      advogado. Entregue em 2026-11-22. [R] (P)
- [ ] **Verificação em duas etapas** — espera a decisão 1.3, quando houver cliente de porte. [R] (M)

---

## 3. Arquivo — mais adiante, sem data

Desenhado e registrado para que ninguém comece pelo atalho, mas **não é requisito** e não entra
na fila de trabalho. Volta para cima quando o dono do produto decidir.

### Série de eventos [A]

A entidade que falta para casa noturna e para quem faz vários eventos por mês: "criar as quatro
sextas de novembro", "média da Sexta Baile", um lar para o custo que se repete toda semana. A cor
derivada do nome (que ignora dígitos) mostra que a ideia já está meio presente. **É a maior das
adições de produto e pede desenho antes de código.** Detalhe em AUDITORIA-DE-PRODUTO.md, seção 9.

### Parcelas e lote de ingresso [A]

Para festival (perfil 8.4 da auditoria): agendar o que vai sair em parcelas, não só registrar o
que saiu, e controlar lotes de ingresso. Só se festival entrar no recorte do produto.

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
