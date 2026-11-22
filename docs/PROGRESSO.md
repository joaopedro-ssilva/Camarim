# Onde a rodada parou

Atualizado a cada entrega. Se a sessão acabar no meio, é daqui que se retoma.

## Rodada de pagamentos, 2026-11-22

Entregue **em commits locais, sem push e sem migration no Neon**, esperando o OK do dono do produto:

- Conserto do **Duplicar evento, que está quebrado em produção**.
- Livro de pagamentos (0019), custo fixo por mês na fila, A receber (0020), arquivados e excluir de vez.
- Custo percentual com valor na fila, e vencimento que anda junto ao duplicar.
- `JORNADAS-DE-PRODUTOR.md` e `FREEMIUM.md`.

**Para subir:** `ROADMAP.md`, seção 1.4. Migrations no Neon primeiro, push depois, e só então tirar a
ponte `ponte_pagamento_antigo`.

**Em aberto, sem causa achada:** a auditoria de layout acusou um erro de hidratação do React (#418)
em 1 de 5 execuções, sem dizer a rota. Três repetições com rastreio por rota não o reproduziram. Se
voltar, o log da auditoria precisa dizer em que tela foi.

**Esperando decisão do dono do produto** (`ROADMAP.md`, seção 1.3): base do percentual, freemium e
preço, divisão entre sócios, verificação em duas etapas. O Estoque está semi-aprovado, até a prática
com o Daniel.

**Melhorias de modelagem que ficaram de propósito** (`MODELAGEM-DO-BANCO.md`): renomear `canal_post`
(3.5) e trocar os `enum` antigos por `text` + CHECK (3.3). Valem quando alguém for mexer nessas
tabelas, e cada uma pede migration em dois passos.

**Backups do Neon** feitos antes da limpeza: `migracao/backups/` (fora do git). O mais recente é
anterior à 0017: faça um novo antes de aplicar a 0019.
