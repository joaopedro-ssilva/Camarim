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
- [ ] **Autorizar o `db:migrate` no Neon** que aplica as chaves compostas (item 2.1). Sem
      migration nova do Drizzle: só refaz `constraints.sql`. Se houver alguma referência cruzada
      antiga no banco, ele para e avisa — nada é apagado.
- [ ] **Preencher os dados da empresa** em `src/lib/termos.ts`, objeto `RESPONSAVEL`: razão social,
      CNPJ, endereço, e-mail de privacidade e cidade do foro. **E subir `VERSAO_DOS_TERMOS`** no
      mesmo commit. Isso tira as lacunas das páginas e liga o modal que pede o aceite a quem já tem
      conta. [R]
- [ ] **Criar o e-mail de privacidade** (ex.: `privacidade@seudominio`) e decidir quem lê. É o canal
      do titular que a LGPD exige; os termos e a política já apontam para ele. [R]
- [ ] **Revisão dos termos e da política por um advogado.** Estão escritos a partir do que o código
      faz; o advogado ajusta a forma. [R]
- [ ] **Prazo do registro de atividade.** Sugestão: guardar enquanto a organização existir (como
      hoje) e anonimizar o dado pessoal de quem foi excluído (item 2.1). Alternativa: apagar o que
      tiver mais de 5 anos. [R]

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

- [ ] **Receita com data de recebimento?** Sem ela não existe "a receber" nem fluxo de caixa
      (repasse de plataforma em D+30). Se sim, entra como item 2.2. [R]
- [ ] **Excluir evento** (hoje só arquivar)? Sugestão: rascunho sem custo nem receita pode ser
      excluído; o resto continua só arquivável. [R]
- [ ] **Sentry**: ligar? Se sim, entra na lista de fornecedores e na política **antes**. [R]
- [ ] **Deploy automático na VPS** a cada push (o Actions entra por SSH)? Hoje seria manual.
- [ ] **Preço e planos** — a landing está sem preço por decisão de 2026-11-11.

---

## 2. A fazer (código)

### 2.1 Antes do próximo cliente — LGPD e integridade

- [x] **Pessoa e local da mesma organização.** O service conferia categoria e canal, mas não pessoa
      (custo) nem local (evento): dava para gravar o id de outra produtora. Entregue em
      2026-11-19, com teste de isolamento. [R] (P)
- [x] **Chave estrangeira composta** `(coluna, organizacao_id)` em TODA referência entre tabelas
      de dados (pessoa, local, categoria, canal, evento, campanha), como defesa no banco do item
      acima. Entregue em 2026-11-19 em `constraints.sql` — **em produção, só vale depois de rodar
      `db:migrate` no Neon** (o código não depende dela; pode ir antes ou depois do push).
      DESAFIOS.md 1.49. [R] (M)
- [ ] **Anonimizar o registro de atividade ao excluir pessoa.** Hoje a ficha inteira (nome,
      telefone, Pix) fica no registro, que ninguém altera, e desfaz a anonimização. Função
      `security definer` que troca os campos pessoais por "(anonimizado)" nos registros daquela
      pessoa; o mesmo para o comprador de venda externa excluída. Teste de integração. [R] (M)
      [migration]
- [ ] **Registros de acesso por 6 meses** (Marco Civil, art. 15): usuário, IP e data/hora de cada
      entrada, gravados no gancho de sessão e apagados aos 6 meses. Depois, atualizar a linha
      "Acesso e segurança" da política com o prazo exato. [R] (P) [migration]
- [x] **Ajuda nos campos de dado pessoal**: na chave Pix, "prefira e-mail ou chave aleatória" (a
      chave costuma ser o CPF); nas observações, "não anote documento nem dado sensível".
      Entregue em 2026-11-19. [R] (P)

### 2.2 Próxima rodada de produto

- [ ] **Custo fixo com pagamento por mês, na fila de Contas a pagar.** Aluguel e contador não têm
      "pago em novembro" e não aparecem na fila. Tabela `pagamento_recorrente` (uma linha por
      competência); a fila junta os dois tipos. Ler DESAFIOS.md 1.30 antes: o dinheiro novo entra
      em todas as somas. [R] (M) [migration]
- [ ] **Exportar a organização inteira** (cadastros, eventos, custos, receitas) num arquivo só.
      Portabilidade da LGPD e saída limpa do cliente; hoje só há CSV por evento. [R] (M)
- [ ] **Excluir a organização oferece exportar antes**, depende do item acima. [R] (P)
- [ ] **Excluir a própria conta.** Dono único de organização com outros membros precisa passar a
      posse antes. [R] (M)
- [x] **Sair de uma organização** (membro que não é dono), em Configurações. Entregue em
      2026-11-19. [R] (P)
- [ ] **Transferir a posse / segundo dono.** Se o único dono sair da empresa, ninguém mais convida,
      remove ou exclui. [R] (M)
- [ ] **Trocar o próprio e-mail**, com confirmação no endereço novo (`changeEmail` do Better
      Auth). [R] (M)
- [x] **Login abre a última organização usada**, não a primeira. Entregue em 2026-11-19. [F] (P)
- [x] **Mensagem clara para "muitas tentativas"** nas telas de entrada. Entregue em 2026-11-19.
      [F] (P)
- [ ] **Receita com data de recebimento e fila "a receber"** — se a decisão 1.3 for sim. [R] (M)
      [migration]

### 2.3 Melhorias, sem urgência

- [ ] **"Desfazer" nas outras exclusões**: cadastros, posts da divulgação, custos fixos. A peça
      `grades/exclusao-adiada.ts` já é genérica. [F] (M)
- [ ] **"Salvando…" fora das grades**: um indicador só, na casca, com `useIsMutating`. [F] (P)
- [x] **Reenviar convite** sem cancelar e convidar de novo. Entregue em 2026-11-19. [R] (P)
- [ ] **Convite duplicado**: índice único parcial `(organization_id, email) where status =
      'pending'`. [R] (P) [migration]
- [ ] **Limpeza diária** de sessões expiradas, `rate_limit`, `verification` e convites vencidos. Na
      VPS, no mesmo cron do backup. [R] (P)
- [ ] **Ver e encerrar sessões abertas** em Configurações. [R] (M)
- [ ] **Excluir evento rascunho** — se a decisão 1.3 for sim. [R] (P)
- [ ] **Ctrl+K com mais alvos**: pessoas, categorias e locais pelo nome, e ações. [F] (M)
- [ ] **Densidade compacta nas tabelas de leitura** (Eventos em Tabela, Comparativo). [F] (P)
- [ ] **Contas a pagar em lotes** acima de ~120 contas. [F] (P)
- [ ] **CI mais barato**: auditoria de layout só em PR e na `main`, com cache do build. [F] (P)
- [ ] **Ações de linha em tablet**: um "⋯" por linha, só no toque. [F] (M)
- [ ] **Seletor de organização no celular com a logo grande** e o papel em cada conta. [F] (P)
- [ ] **Teste de toque no CI** (`setTouchEmulationEnabled`). [F] (P)

### 2.4 Documentos internos

- [ ] **Roteiro de incidente de segurança**, uma página: quem decide, como avisar a produtora e a
      ANPD (Resolução CD/ANPD nº 15/2024: 3 dias úteis). [R] (P)
- [ ] **Registro das operações de tratamento** (LGPD, art. 37), formalizando as tabelas da política
      e a seção 3.1 da revisão. [R] (P)
- [ ] **Verificação em duas etapas** — quando houver cliente de porte. [R] (M)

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
