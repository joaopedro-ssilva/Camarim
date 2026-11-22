# Onde a rodada parou

Atualizado a cada entrega. Se a sessão acabar no meio, é daqui que se retoma.

## Rodada de 2026-11-22

Toda a fila de código do `ROADMAP.md` que não depende de decisão foi entregue e publicada, inclusive o
módulo de Estoque (`ESTOQUE.md`). O estado item a item está no próprio roadmap.

**Esperando decisão do dono do produto** (`ROADMAP.md`, seção 1.3):

- Tabela de pagamento, que destrava o custo fixo pago mês a mês.
- Receita com data de recebimento e fila "a receber".
- Excluir evento rascunho.
- Verificação em duas etapas.

**Melhorias de modelagem que ficaram de propósito** (`MODELAGEM-DO-BANCO.md`): renomear `canal_post`
(3.5) e trocar os `enum` antigos por `text` + CHECK (3.3). Valem quando alguém for mexer nessas
tabelas, e cada uma pede migration em dois passos.

**Backups do Neon** feitos antes da limpeza: `migracao/backups/` (fora do git).
