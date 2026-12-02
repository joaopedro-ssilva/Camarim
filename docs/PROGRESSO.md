# Onde a rodada parou

Atualizado a cada entrega. Se a sessão acabar no meio, é daqui que se retoma.

## Pausa de 2026-12-02 (apresentação do TCC)

O desenvolvimento parou aqui para montar os slides finais. Ao voltar, retome por:

1. **Decidir a regra comercial de agora** (cadastro aberto, termos incompletos, sem preço): deixar
   claro que é beta na landing (recomendado), fechar o cadastro só para convidados, ou deixar como
   está enquanto o link não é divulgado.
2. **Base do percentual (comissão)**: adiada até perguntar ao Daniel como ele paga promoter
   (`ROADMAP.md` 1.3).
3. **Limpeza da ponte** `ponte_pagamento_antigo` (`ROADMAP.md` 1.4), sem urgência.
4. Próxima rodada de produto: `ROADMAP.md` 2.2.1, a começar pelo fluxo de caixa de 30 dias.

## Rodada de pagamentos, 2026-11-22

**No ar** desde 2026-11-22 (`694ddec`), com as migrations 0019 e 0020 aplicadas no Neon:

- Conserto do **Duplicar evento, que está quebrado em produção**.
- Livro de pagamentos (0019), custo fixo por mês na fila, A receber (0020), arquivados e excluir de vez.
- Custo percentual com valor na fila, e vencimento que anda junto ao duplicar.
- `JORNADAS-DE-PRODUTOR.md` e `FREEMIUM.md`.

**Falta só uma limpeza, sem urgência:** tirar a `ponte_pagamento_antigo` (`ROADMAP.md`, seção 1.4).

**Em aberto, sem causa achada:** a auditoria de layout acusou um erro de hidratação do React (#418)
em 1 de 5 execuções, sem dizer a rota. Três repetições com rastreio por rota não o reproduziram. Se
voltar, o log da auditoria precisa dizer em que tela foi.

**Esperando decisão do dono do produto** (`ROADMAP.md`, seção 1.3): base do percentual, freemium e
preço, divisão entre sócios, verificação em duas etapas. O Estoque está semi-aprovado, até a prática
com o Daniel.

**Melhorias de modelagem que ficaram de propósito** (`MODELAGEM-DO-BANCO.md`): renomear `canal_post`
(3.5) e trocar os `enum` antigos por `text` + CHECK (3.3). Valem quando alguém for mexer nessas
tabelas, e cada uma pede migration em dois passos.

**Backups do Neon:** `migracao/backups/` (fora do git). O mais recente é o de antes da 0019.
