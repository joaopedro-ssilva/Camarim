-- A marca de bilheteria muda de lugar: de cada linha de receita para a
-- CATEGORIA da receita.
--
-- O `db:generate` produziu só ADD + DROP, nessa ordem, sem nada no meio. Rodar
-- assim contra banco com dado perderia toda marcação existente em silêncio: a
-- coluna nova nasce `false` para todo mundo e a antiga é derrubada logo depois.
-- O UPDATE do meio é o passo que o gerador não tem como inventar.
--
-- Por que a marca mudou de lugar: ela obrigava a marcar um checkbox em toda
-- receita lançada, e é propriedade da categoria — "Bilheteria" é sempre
-- bilheteria, "Bar" nunca é. Ver o comentário em `db/schema/cadastros.ts`.

ALTER TABLE "categoria" ADD COLUMN "eh_bilheteria" boolean DEFAULT false NOT NULL;--> statement-breakpoint

-- Herda o que já estava marcado.
--
-- `EXISTS` e não `JOIN`: basta UMA receita marcada para a categoria inteira
-- passar a contar, e com JOIN a mesma categoria apareceria repetida.
--
-- Restringir a `natureza = 'receita'` é defensivo: a marca não tem significado
-- em categoria de custo, e `custo_evento` nunca teve essa coluna — mas deixar o
-- UPDATE aberto convidaria a marcar categoria de custo numa refatoração futura.
UPDATE "categoria" AS c
SET "eh_bilheteria" = true
WHERE c."natureza" = 'receita'
  AND EXISTS (
    SELECT 1
    FROM "receita_evento" AS r
    WHERE r."categoria_id" = c."id"
      AND r."eh_bilheteria" = true
  );--> statement-breakpoint

ALTER TABLE "receita_evento" DROP COLUMN "eh_bilheteria";
