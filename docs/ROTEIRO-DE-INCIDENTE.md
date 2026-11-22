# Roteiro de incidente de segurança

Para quem estiver de plantão quando algo der errado. Leia na hora, siga na ordem. **Rascunho técnico:
os prazos e o texto das comunicações precisam passar pelo advogado antes do primeiro cliente.**

**É incidente** quando alguém pode ter visto, copiado, alterado ou apagado dado que não devia:
senha ou chave vazada, dado de uma produtora aparecendo para outra, conta invadida, banco exposto,
backup perdido, arquivo com dado real enviado para o lugar errado.

## 1. Primeira hora: conter

Quem decide é o **responsável pelo sistema** (hoje, o dono do produto). Anote o horário de tudo.

1. **Não apague nada.** Log, registro de atividade e banco são a prova do que aconteceu. Antes de
   mexer, tire um backup (`docs/DEPLOY-VPS.md`, ou `pg_dump` do Neon).
2. **Feche a porta**, conforme o caso:

| O que aconteceu | O que fazer |
|---|---|
| Senha do banco vazou | Trocar `camarim_app` e o dono no painel do Neon; atualizar a Vercel e o `.env.neon.local` |
| `BETTER_AUTH_SECRET` vazou | Trocar na Vercel e publicar de novo: derruba todas as sessões |
| Chave do Resend, do Blob ou do R2 vazou | Revogar no painel do fornecedor e gerar outra |
| Conta de cliente invadida | Apagar as sessões da pessoa (`delete from session where user_id = '...'`) e pedir troca de senha |
| Bug mostrando dado de outra produtora | Tirar a rota do ar ou voltar o deploy anterior na Vercel, **antes** de investigar |
| Sistema inteiro comprometido | Pausar o projeto na Vercel e o banco no Neon |

## 2. Primeiras 24 horas: entender

Responda por escrito:

- **O que** aconteceu, **quando** começou e quando foi contido?
- **Quais produtoras** e **quais pessoas** foram afetadas? Quantas?
- **Quais dados**: nome, telefone, e-mail, chave Pix, valores, senha (guardada só cifrada)?
- O dado foi **visto**, **copiado**, **alterado** ou **apagado**?

Onde olhar: registro de atividade (`registro_de_alteracao`, inclusive o autor), registro de acesso
(`registro_de_acesso`: usuário, IP e hora de cada entrada, seis meses), logs da Vercel e do Neon.

## 3. Avisar: quem e quando

**Decida se há risco ou dano relevante aos titulares.** Em geral há quando envolve dado financeiro,
de autenticação, ou muita gente. Na dúvida, trate como relevante e fale com o advogado.

| Quem | Quando | Observação |
|---|---|---|
| **Produtora afetada** | Assim que confirmar, no mesmo dia se possível | Para os dados que ela cadastrou, ela é a **controladora** e nós somos operadores: é ela quem responde aos titulares, e precisa saber para isso |
| **ANPD** | **3 dias úteis** a partir de saber que dados pessoais foram afetados (Resolução CD/ANPD nº 15/2024) | Para os dados em que somos controladores (contas). Agente de pequeno porte pode ter prazo em dobro: confirmar com o advogado |
| **Titulares** | Mesmo prazo | Linguagem simples, direto a cada pessoa quando possível |

**O aviso precisa dizer:** o que aconteceu, quais dados, quantas pessoas, os riscos, o que já foi
feito, o que a pessoa deve fazer (trocar a senha, desconfiar de contato pedindo Pix) e como falar
com a gente.

## 4. Depois

1. Corrigir a causa, com teste que falharia antes da correção.
2. Registrar em `docs/DESAFIOS.md` o que falhou e por quê.
3. **Guardar o registro do incidente por pelo menos 5 anos**: fatos, decisões, datas, quem foi
   avisado. Mesmo quando se decide não comunicar, o motivo fica escrito.

## Contatos

| Papel | Quem | Contato |
|---|---|---|
| Responsável pelo sistema | _preencher_ | _preencher_ |
| Encarregado / canal de privacidade | _preencher_ | _preencher_ |
| Advogado | _preencher_ | _preencher_ |
