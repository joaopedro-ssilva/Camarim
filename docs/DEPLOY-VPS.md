# Deploy na VPS (Oracle Cloud, ARM)

Plano para tirar o sistema da Vercel + Neon e rodar tudo numa VPS própria, em Docker, banco
incluído. Decidido com o dono do produto em 2026-11-18:

- **VPS:** Oracle Cloud, tier gratuito — Ampere A1 (**ARM64**), até 4 vCPUs e 24 GB de RAM.
  Divide a máquina com um servidor de Minecraft (e um sistema que vai sair).
- **Imagens** (logo e foto do cartaz): **Cloudflare R2**, no lugar do Vercel Blob.
- **Backup diário do banco:** **Cloudflare R2**, num bucket separado, cifrado.
- **Transição:** migrar TUDO para a VPS. O banco do Neon é copiado (a conta do Daniel vai junto),
  o domínio passa a apontar para a VPS e a Vercel é desligada depois de conferido.

Este arquivo é o plano, o passo a passo e o manual de operação. O que já está feito é marcado
com ✅; as perguntas em aberto estão na seção 6.

---

## 1. O desenho

```
                 internet (80, 443)
                        │
                   ┌────▼────┐
                   │  caddy  │  HTTPS automático (Let's Encrypt), único serviço exposto
                   └────┬────┘
                        │ rede interna do compose
                   ┌────▼────┐
                   │   app   │  Next.js "standalone", sem estado em disco
                   └────┬────┘
                        │
                 ┌──────▼──────┐        ┌──────────┐
                 │  postgres   │◄───────┤  backup  │  pg_dump diário → cifrado (age) → R2
                 └─────────────┘        └──────────┘
                        ▲
                 ┌──────┴──────┐
                 │   migrar    │  roda ANTES do app: migrations, RLS, acesso, auditoria,
                 └─────────────┘  papel camarim_app — e sai
```

**Por que tudo em Docker, banco incluído:** uma máquina, um `docker compose up`, sem custo de
banco gerenciado e sem o limite do plano grátis do Neon. O preço é que o backup passa a ser
responsabilidade nossa — por isso ele é um serviço do compose, e não uma tarefa lembrada.

**Por que construir a imagem NA VPS, e não no GitHub:** a Oracle grátis é ARM. Construir no
GitHub (que é x86) exigiria emulação QEMU — um build do Next de 2 minutos vira 20+. Na VPS o
build é nativo e, com 24 GB, não aperta nada.

**O que NÃO muda:** a separação dos dois papéis de banco (CLAUDE.md seção 5). O app conecta como
`camarim_app`, sem BYPASSRLS e sem posse das tabelas; só o `migrar` usa o dono. Postgres não
expõe porta para fora do compose.

### Os arquivos

| arquivo | o que é |
|---|---|
| `Dockerfile` | estágios `deps` → `build` → `app` (standalone, usuário sem root) e `migrar` |
| `compose.vps.yml` | os cinco serviços; projeto `camarim-producao` |
| `deploy/Caddyfile` | HTTPS, cabeçalhos de segurança, limite de envio, proxy para o app |
| `deploy/backup/` | imagem do backup (postgres 16 + age + rclone), cron das 03h, restauração |
| `.env.vps.example` | modelo dos segredos; o `.env.vps` de verdade só existe na VPS |
| `scripts/vps/deploy.sh` | puxa, constrói, sobe; volta para a imagem anterior se o app novo não ficar saudável |
| `scripts/vps/backup-agora.sh` | backup fora de hora (antes de mexer em algo) |
| `scripts/vps/restaurar.sh` | restaura um backup, com confirmação |
| `scripts/vps/copiar-do-neon.sh` | traz o banco do Neon (a virada) |
| `scripts/vps/copiar-imagens-para-r2.ts` | traz as imagens do Vercel Blob e troca as URLs |
| `src/app/api/saude` | 200 se app e banco respondem — healthcheck do compose e do Caddy |

---

## 2. As fases

### Fase A — o projeto pronto para container ✅ (código, testado nesta máquina)

1. ✅ `next.config.ts` com `output: 'standalone'`.
2. ✅ `Dockerfile` em estágios sobre `node:24-alpine` (tem ARM64; o `sharp` tem binário
   `linuxmusl-arm64`). Imagem do app: ~410 MB.
3. ✅ `GET /api/saude`.
4. ✅ Armazenamento em **R2** (`lib/armazenamento.ts`), API S3 assinada com `aws4fetch`. Ordem:
   R2 se configurado → Vercel Blob → pasta local (só dev). A exclusão decide pela URL, então
   imagem antiga do Blob e nova do R2 convivem durante a virada.
5. ✅ `compose.vps.yml`, `Caddyfile`, `.env.vps.example`.
6. ✅ Backup: `pg_dump -Fc` → `age` (chave PÚBLICA na VPS) → `rclone` para o R2, 03h de
   Brasília, 30 dias de retenção.
7. ✅ Scripts de `scripts/vps/`.
8. ✅ Compose inteiro testado no Docker Desktop com `DOMINIO=localhost` — ver "O que foi
   provado" abaixo.

Três consertos que a Fase A achou e que valem **também para a Vercel e o CI de hoje**:

- **Fontes auto-hospedadas** (`src/app/fontes/`, `next/font/local`). O `next/font/google`
  quebrava num build limpo: o Google devolve fonte de eixo variável numa URL sem extensão, e o
  carregador do Next lê `null`. Só passava aqui por causa do cache da `.next` — o CI, que
  constrói do zero, provavelmente estava vermelho desde o último push. As mesmas quatro fontes
  (Archivo com o eixo de largura 62–125%, que o cartaz usa a 66%; Syne; Instrument Serif normal
  e itálico), subconjunto latino.
- **`package-lock.json` com as dependências opcionais de Linux.** O lock gerado no Windows não
  tinha `@emnapi/*`, e `npm ci` no Linux (CI e Docker) falhava. O lock agora é a união dos dois
  e passa `npm ci` no Windows, no Alpine e no Debian.
- **Nome do projeto compose `camarim-producao`**, não `camarim`: com o nome da pasta, o
  `--remove-orphans` do deploy apagaria o Postgres de desenvolvimento de quem testasse na
  própria máquina.

#### O que foi provado (2026-11-18, Docker Desktop)

| teste | resultado |
|---|---|
| `/api/saude` por HTTPS; HTTP redireciona (308) | ✅ |
| Cabeçalhos HSTS, nosniff, X-Frame, Referrer, Permissions; `Server` removido | ✅ |
| App conecta como `camarim_app` (`rolsuper` f, `rolbypassrls` f), não recebe a URL de dono, roda como usuário `camarim` | ✅ |
| `npm run verificar` (190 unitários + 34 de isolamento) | ✅ |
| Auditoria de layout nas 7 larguras contra o build do container, console incluído | ✅ nenhum problema |
| Fontes locais carregadas de verdade (não o substituto) | ✅ |
| Envio de logo → URL pública do bucket → excluir → 404 | ✅ (S3Mock no lugar do R2) |
| `copiar-do-neon.sh` com um Postgres 16 como origem | ✅ |
| `copiar-imagens-para-r2.ts` com as duas imagens REAIS do Blob de produção; segunda execução não faz nada | ✅ |
| Backup cifrado; cron das 03h instalado | ✅ |
| Restauração desfaz uma alteração; com chave errada, falha, o banco fica intacto e o app volta | ✅ |
| `deploy.sh` com um app que nunca fica saudável → volta para a imagem anterior, site responde | ✅ |

Não testável fora da VPS: o certificado do Let's Encrypt (precisa do domínio real) e o R2 de
verdade (o S3Mock fala a mesma API; o backup via `rclone` foi testado só no destino de pasta).

### Fase B — preparar a VPS (você, com o passo a passo da seção 3)

### Fase C — primeiro deploy e cópia do Neon (seção 3, passos 8 a 11)

### Fase D — virada (seção 3, passo 12)

---

## 3. Passo a passo

Os comandos supõem **Ubuntu** (a imagem padrão da Oracle). Se a VPS for Oracle Linux, o Docker
instala igual, e o firewall é `firewall-cmd` no lugar do `iptables` — me avise que eu reescrevo
o passo 3.

### Fase B — preparar a VPS

**1. Ver o que já ocupa a máquina.**

```bash
sudo ss -tlnp | grep -E ':(80|443) '   # NADA pode estar nas portas 80 e 443
free -h                                 # memória livre
df -h /                                 # disco: reserve uns 10 GB para imagens e banco
```

Se o "outro sistema" que vai sair usa 80/443, ele precisa sair antes (ou ir para trás do Caddy —
seção 6, pergunta 2). O Minecraft, na 25565, não conflita.

**2. Instalar o Docker.**

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
# saia e entre de novo no SSH, e confira:
docker compose version     # precisa ser 2.20 ou mais nova
```

Se o Minecraft já roda em Docker, o Docker já está lá — pule.

**3. Abrir as portas 80 e 443 — nos DOIS firewalls da Oracle.** O mesmo que você já fez para a
porta do Minecraft:

- **Painel da Oracle:** Networking → Virtual Cloud Networks → a VCN → a subnet → Security List
  → *Add Ingress Rules*: origem `0.0.0.0/0`, TCP, porta `80`; outra com TCP `443`; outra com
  **UDP** `443` (HTTP/3, opcional).
- **Dentro da VPS** (a imagem da Oracle vem com uma regra REJECT no fim do iptables):

  ```bash
  sudo iptables -I INPUT -p tcp -m multiport --dports 80,443 -j ACCEPT
  sudo iptables -I INPUT -p udp --dport 443 -j ACCEPT
  sudo netfilter-persistent save
  ```

**4. DNS.** No painel de quem cuida do domínio, um registro **A** do nome escolhido
(ex.: `app.suaempresa.com.br`) para o IP público da VPS. Se o DNS for da Cloudflare, deixe a
**nuvem cinza** ("DNS only"): o Caddy emite o certificado sozinho e a nuvem laranja atrapalha a
emissão. Confira com `nslookup app.suaempresa.com.br` antes do passo 8.

**5. Cloudflare R2 — dois buckets, dois tokens.**

1. R2 → *Create bucket* → `camarim-imagens`. Em *Settings* → *Public access*: ligue um domínio
   próprio (ex.: `imagens.suaempresa.com.br`, se o domínio estiver na Cloudflare) **ou** o
   `r2.dev` (serve para começar; a Cloudflare limita a vazão dele e não recomenda para
   produção). O endereço vira o `R2_URL_PUBLICA`.
2. *Create bucket* → `camarim-backups`. **Sem** acesso público.
3. R2 → *Manage API tokens* → *Create API token*: permissão **Object Read & Write**, aplicado
   **só** ao bucket `camarim-imagens`. Guarde o *Access Key ID* e o *Secret* →
   `R2_CHAVE_ID` / `R2_CHAVE_SECRETA`.
4. Outro token, igual, **só** no `camarim-backups` → `R2_BACKUP_CHAVE_ID` /
   `R2_BACKUP_CHAVE_SECRETA`.
5. O endpoint aparece na tela do token: `https://<id-da-conta>.r2.cloudflarestorage.com` →
   `R2_ENDPOINT`.

Dois tokens de propósito: se alguém tirar o token de imagens do app, não chega aos backups.
Não precisa de CORS — o envio passa pelo servidor.

**6. Chave do backup — na SUA máquina, não na VPS.**

```powershell
winget install FiloSottile.age
age-keygen -o camarim-backup-chave.txt
```

A linha `# public key: age1...` vai para o `.env.vps` (`BACKUP_CHAVE_PUBLICA`). **O arquivo
inteiro é a chave privada:** guarde num gerenciador de senhas e numa cópia fora do computador.
Sem ele, os backups são ilegíveis — é o ponto. Ele só vai para a VPS na hora de restaurar, e sai
depois.

**7. Clonar o repositório e preencher o `.env.vps`.** O repositório é privado: crie uma *deploy
key* só de leitura.

```bash
ssh-keygen -t ed25519 -f ~/.ssh/camarim_deploy -N ''
cat ~/.ssh/camarim_deploy.pub
# GitHub → repositório → Settings → Deploy keys → Add (SEM permissão de escrita)
cat >> ~/.ssh/config <<'EOF'
Host github.com
  IdentityFile ~/.ssh/camarim_deploy
EOF
git clone git@github.com:<dono>/<repositorio>.git ~/camarim
cd ~/camarim
cp .env.vps.example .env.vps && chmod 600 .env.vps
openssl rand -hex 24       # rode três vezes: SENHA_BANCO_ADMIN, SENHA_BANCO_APP, ...
openssl rand -base64 32    # BETTER_AUTH_SECRET
nano .env.vps
```

O `BETTER_AUTH_SECRET` pode ser novo: as senhas não dependem dele, só as sessões — todo mundo
entra uma vez de novo. O `RESEND_API_KEY` e o `EMAIL_REMETENTE` são os mesmos da Vercel.

### Fase C — primeiro deploy e cópia do Neon

**8. Subir.**

```bash
./scripts/vps/deploy.sh
```

O primeiro build leva alguns minutos (ARM nativo). No fim: `https://<domínio>/api/saude` deve
dar `{"ok":true}`, com cadeado. O banco nasce vazio, com as migrations aplicadas.

**9. Copiar o Neon.** Combine um horário com o Daniel: o que for gravado no site da Vercel
DEPOIS da cópia não vem junto.

```bash
 ./scripts/vps/copiar-do-neon.sh 'postgresql://neondb_owner:<senha>@<host-sem-pooler>.neon.tech/neondb?sslmode=require'
```

- O espaço no começo da linha tira a senha do histórico do bash.
- Use o host **sem** `-pooler` (o `pg_dump` não funciona bem pelo pooler).
- Use a senha **nova** do `neondb_owner` — a antiga apareceu numa conversa e precisa ser trocada
  (CLAUDE.md, "Pendente de segurança"). Este é um bom momento.
- No fim ele mostra `usuários|organizações|eventos`; hoje o Neon tem **3|3|16**.

**10. Copiar as imagens do Vercel Blob para o R2.** Hoje são duas: uma foto de cartaz e uma logo.

```bash
docker compose -f compose.vps.yml --env-file .env.vps run --rm migrar \
  npx tsx scripts/vps/copiar-imagens-para-r2.ts
```

**11. Conferir antes de avisar alguém.** Entrar com a conta do Daniel e com a sua; abrir um
evento; ver a logo e o cartaz; Configurações → Registro de atividade; mandar um "esqueci a senha"
para você mesmo (prova o Resend com o link no domínio novo). Depois, provar o backup:

```bash
./scripts/vps/backup-agora.sh              # tem que aparecer no bucket camarim-backups
scp camarim-backup-chave.txt vps:~/        # da SUA máquina
./scripts/vps/restaurar.sh <nome-do-arquivo-no-R2> ~/camarim-backup-chave.txt
rm ~/camarim-backup-chave.txt
```

Restaurar logo depois da cópia não perde nada (o backup é igual ao banco) e prova o caminho
inteiro: R2 → decifrar → restaurar → migrar → app no ar. Backup que nunca foi restaurado é
esperança, não backup.

### Fase D — virada

**12.**

0. **Antes da virada — privacidade.** Os termos prometem avisar os clientes antes de trocar
   fornecedor. Uns dias antes: avisar as produtoras; trocar a lista `FORNECEDORES` de
   `src/lib/termos.ts` (Oracle Cloud com a região escolhida, Cloudflare R2, Resend) e subir
   `VERSAO_DOS_TERMOS` — o modal pede o aceite de novo a todo mundo. Ver
   docs/REVISAO-DE-FLUXOS-E-LGPD.md, seção 3.
1. Avisar o Daniel do endereço novo.
2. **Vercel:** desligar o projeto — ou, se quiser que o link antigo leve ao novo, um último
   deploy com um redirecionamento de tudo para o domínio novo (seção 6, pergunta 8).
3. **Neon:** deixar parado por uma ou duas semanas como volta de emergência, sem ninguém
   gravando; depois apagar o projeto.
4. **Vercel Blob:** apagar a store `camarim-blob` depois de conferir as imagens no R2.
5. Atualizar a seção "Produção hoje" do CLAUDE.md.

---

## 4. Operação do dia a dia

Tudo de dentro de `~/camarim` na VPS. Para encurtar:

```bash
alias dc='docker compose -f compose.vps.yml --env-file .env.vps'
```

| quero… | comando |
|---|---|
| publicar o que está no `main` | `./scripts/vps/deploy.sh` (migration roda sozinha, antes do app) |
| ver o log do app | `dc logs -f --tail 100 app` |
| ver o log do backup | `dc logs --tail 20 backup` |
| backup agora | `./scripts/vps/backup-agora.sh` |
| restaurar | `./scripts/vps/restaurar.sh <arquivo> <chave-privada>` |
| abrir o banco | `dc exec postgres psql -U camarim camarim` |
| ver o estado | `dc ps` |
| reiniciar só o app | `dc restart app` |

**O deploy deixa de ser automático.** Push no `main` continua rodando o CI no GitHub, mas não
publica: publicar é rodar o `deploy.sh` na VPS. A regra "migration antes do push" do CLAUDE.md
deixa de existir — o `migrar` roda antes do app em todo deploy, na ordem certa por construção.

**Se o deploy falhar**, o script mostra o log e volta para a imagem anterior. O banco não volta:
uma migration nova já aplicada continua aplicada — e o código anterior convive com ela (ignora
o que não conhece).

**Atualizar o Postgres de versão maior** (16 → 17) não é automático e não deve ser: é dump,
volume novo, restore. A imagem fica fixada em `postgres:16-alpine`.

---

## 5. Decisões já tomadas (e por quê)

- **Build na VPS, não no GitHub Actions** — ARM; ver seção 1.
- **`node:24-alpine`** — tem ARM64 oficial; `sharp` tem binário musl-arm64.
- **R2 via `aws4fetch`, não `@aws-sdk/client-s3`** — o SDK pesa dezenas de MB e puxa centenas
  de arquivos; precisamos de PUT, DELETE e LIST assinados.
- **Backup cifrado com `age` e chave pública na VPS** — quem invadir a VPS não consegue ler os
  backups antigos; quem tiver só o bucket também não. A chave privada fica com o dono do produto.
- **Restauração em transação única** (`pg_restore --single-transaction`) — falhar no meio não
  deixa o banco metade antigo, metade backup; e o script religa o app nos dois casos.
- **Migrations como serviço do compose que roda e sai** — automatiza a ordem "migration antes do
  app" que hoje é feita à mão.
- **Caddy, não Nginx + Certbot** — HTTPS e renovação sem configuração. Sem e-mail de conta no
  Let's Encrypt: desde 2025 ele não manda aviso de vencimento, e a renovação é automática.
- **Fontes no repositório** — o build não depende do Google Fonts estar no ar (nem de a URL ter
  extensão).
- **Volta automática do deploy** pela tag `camarim-app:anterior`, e limpeza de imagem sem nome e
  de cache de build com mais de uma semana a cada deploy (disco dividido com o Minecraft).

---

## 6. Dúvidas e questões em aberto

Nenhuma bloqueia o código; todas são para a Fase B em diante.

1. **Qual o domínio?** Subdomínio da empresa (ex.: `app.suaempresa.com.br`) ou domínio próprio do
   produto? O Caddy precisa dele para o certificado. O Resend continua com o subdomínio que já
   está verificado — o domínio do SITE não precisa ser o mesmo do e-mail.
2. **O que ocupa 80/443 hoje?** Se o "outro sistema" é web e vai continuar um tempo, o Caddy
   pode servir os dois (um bloco a mais no `Caddyfile`, com outro nome). Se vai sair, sai antes.
3. **Acesso à VPS:** você roda os comandos do passo a passo, ou me dá acesso SSH para eu fazer?
4. **O DNS do domínio é da Cloudflare?** Se for, dá para usar `imagens.<domínio>` no R2 no lugar
   do `r2.dev` (mais rápido e sem limite de vazão).
5. **Sentry:** continua desligado? Na VPS os logs ficam no `docker compose logs`; sem Sentry, erro
   de produção só aparece se alguém olhar.
6. **Deploy automático:** quer que um push no `main` publique sozinho (o Actions entra na VPS por
   SSH e roda o `deploy.sh`)? É simples, mas põe uma chave da VPS no GitHub. Por enquanto é manual.
7. **Recursos:** com 24 GB não há aperto, mas se o Minecraft for exigente dá para limitar
   memória do app e do banco no compose (ex.: 1 GB e 2 GB). Hoje não há limite.
8. **O link `camarim-demo.vercel.app`** circulou? Se sim, vale um redirecionamento para o
   domínio novo em vez de simplesmente desligar.
9. **Uptime:** sem a Vercel, ninguém avisa se a VPS cair. Um monitor grátis (UptimeRobot, Better
   Stack) batendo em `/api/saude` a cada 5 minutos resolve — quer que eu deixe anotado no roadmap?
