# Registro das operações de tratamento (LGPD, art. 37)

Documento interno, escrito a partir do que o código faz em 2026-11-22. **Precisa de revisão do
advogado** e deve mudar junto com `components/legal/` sempre que mudar o que se guarda, por quanto
tempo ou com quem se compartilha.

**Controlador das contas:** a empresa responsável pelo sistema (dados em `src/lib/termos.ts`, ainda
por preencher). **Dados que a produtora cadastra:** a produtora é a controladora, e o sistema é
**operador**, agindo pelas instruções dela.

## 1. Operações em que o sistema é CONTROLADOR

| Operação | Dados | Titulares | Finalidade | Base legal (art. 7º) | Guarda |
|---|---|---|---|---|---|
| Conta e login | Nome, e-mail, senha cifrada | Usuários | Criar a conta, entrar, recuperar a senha | Execução de contrato (V) | Até excluir a conta |
| E-mails do sistema | Nome, e-mail | Usuários e convidados | Confirmação, troca de senha e de e-mail, convite | Execução de contrato (V) | Não guarda o envio; fica no fornecedor pelo prazo dele |
| Registro de acesso | Usuário, e-mail, IP, navegador, data e hora | Usuários | Marco Civil, art. 15 | Obrigação legal (II) | **6 meses**, apagado automaticamente, inclusive se a conta for excluída |
| Sessão e limite de tentativas | Token, IP, navegador, contagem | Usuários | Segurança | Legítimo interesse (IX) | Sessão até expirar; contagem por 1 dia |
| Aceite dos termos | Versão e data | Usuários | Provar o aceite | Obrigação legal e exercício de direitos (II e VI) | Enquanto a conta existir |

## 2. Operações em que o sistema é OPERADOR

A base legal é definida pela produtora. O sistema trata só para prestar o serviço a ela.

| Operação | Dados | Titulares | Guarda |
|---|---|---|---|
| Cadastro de pessoas | Nome, tipo, telefone, e-mail, Instagram, chave Pix, valor padrão, observações | DJs, equipe, promoters, fornecedores | Até a produtora excluir. Com custo ligado, os dados pessoais são apagados e fica a linha contábil |
| Vendas externas | Nome do comprador, anotação | Compradores | Até a produtora excluir |
| Eventos e dinheiro | Eventos, custos, receitas, pagamentos, estoque, divulgação | Sem dado pessoal, salvo o que a produtora escrever | Enquanto a organização existir |
| Equipe | Membros, papéis, convites | Usuários e convidados | Enquanto a organização existir |
| Registro de atividade | Quem mudou o quê, antes e depois | Usuários e pessoas cadastradas | Enquanto a organização existir. Pessoa e comprador excluídos saem anonimizados |
| Imagens | Logo e foto do cartaz, sem metadados | Quem aparecer na foto | Até a produtora trocar ou excluir |

## 3. Com quem se compartilha

Fonte da verdade: `FORNECEDORES` em `src/lib/termos.ts`.

| Fornecedor | Para quê | Onde |
|---|---|---|
| Vercel | Hospedagem e imagens | Região de São Paulo (GRU1); empresa nos EUA |
| Neon | Banco de dados | São Paulo (`sa-east-1`); empresa nos EUA |
| Resend | Envio de e-mail | Fora do Brasil |

**Muda na virada para a VPS:** Oracle (hospedagem e banco) e Cloudflare R2 (imagens e backup)
entram, Vercel e Neon saem. Atualizar `FORNECEDORES`, a política e este registro (`DEPLOY-VPS.md`,
Fase D, passo 0).

## 4. Direitos do titular: como se atende

| Direito | Como |
|---|---|
| Acesso e portabilidade | O dono exporta tudo em Configurações. O resto, pelo e-mail de privacidade |
| Correção | Nome, e-mail e senha em Configurações. Pessoa cadastrada: a produtora edita |
| Eliminação | Excluir a conta em Configurações. Pessoa cadastrada: a produtora exclui, e o histórico é anonimizado |
| Prazo | 15 dias (art. 19) |

Quando o pedido é sobre dado cadastrado por uma produtora, ela é quem responde: encaminhar a ela.

## 5. Medidas de segurança

Isolamento entre produtoras no banco (RLS forçado, papel de aplicação sem `BYPASSRLS`, chaves
compostas), acesso por evento, senha cifrada, HTTPS, limite de tentativas, registro de atividade à
prova de alteração, teste de isolamento obrigatório no CI, imagens recomprimidas sem metadados e
backup cifrado na VPS. Em caso de incidente: `docs/ROTEIRO-DE-INCIDENTE.md`.
