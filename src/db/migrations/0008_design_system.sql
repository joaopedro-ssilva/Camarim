ALTER TYPE "public"."status_evento" ADD VALUE 'rascunho' BEFORE 'planejado';--> statement-breakpoint
ALTER TABLE "canal_post" ADD COLUMN "tipo" text DEFAULT 'divulgacao' NOT NULL;--> statement-breakpoint
ALTER TABLE "canal_post" ADD COLUMN "percentual_taxa" numeric(5, 2) DEFAULT '0' NOT NULL;--> statement-breakpoint
ALTER TABLE "categoria" ADD COLUMN "uso" text DEFAULT 'evento' NOT NULL;--> statement-breakpoint
ALTER TABLE "custo_evento" ADD COLUMN "valor_pago_centavos" bigint;--> statement-breakpoint
ALTER TABLE "custo_evento" ADD COLUMN "forma_pagamento" text;--> statement-breakpoint
ALTER TABLE "custo_evento" ADD COLUMN "comprovante_nome" text;--> statement-breakpoint
ALTER TABLE "custo_evento" ADD COLUMN "comprovante_url" text;--> statement-breakpoint
ALTER TABLE "receita_evento" ADD COLUMN "canal_id" uuid;--> statement-breakpoint
ALTER TABLE "receita_evento" ADD CONSTRAINT "receita_evento_canal_id_canal_post_id_fk" FOREIGN KEY ("canal_id") REFERENCES "public"."canal_post"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Migracao de DADO — escrita a mao, o `db:generate` nao tem como inventar.
-- ---------------------------------------------------------------------------

-- 1. Uso da categoria de custo, inferido de onde ela JA e usada. Sem isto, toda
--    categoria nasceria 'evento' e o formulario de custo fixo mensal (que so
--    oferece 'fixo' e 'ambos') perderia as categorias que ja tem custo fixo.
UPDATE "categoria" AS c
SET "uso" = CASE
  WHEN EXISTS (SELECT 1 FROM "custo_recorrente" r WHERE r."categoria_id" = c."id")
   AND EXISTS (SELECT 1 FROM "custo_evento" ce WHERE ce."categoria_id" = c."id") THEN 'ambos'
  WHEN EXISTS (SELECT 1 FROM "custo_recorrente" r WHERE r."categoria_id" = c."id") THEN 'fixo'
  ELSE 'evento'
END
WHERE c."natureza" = 'custo';--> statement-breakpoint

-- 2. Cores de identidade: a paleta passou de oito para as seis do design
--    system. Mesma tabela de `LEGADO` em lib/cores.ts, que continua aceitando
--    os slugs antigos na leitura para o caso de algum escapar daqui.
UPDATE "evento" SET "cor" = CASE "cor"
  WHEN 'ardosia' THEN 'neutra'
  WHEN 'azul' THEN 'lilas'
  WHEN 'indigo' THEN 'violeta'
  WHEN 'coral' THEN 'rosa'
  WHEN 'turquesa' THEN 'lima'
  ELSE "cor"
END
WHERE "cor" IN ('ardosia', 'azul', 'indigo', 'coral', 'turquesa');--> statement-breakpoint

UPDATE "categoria" SET "cor" = CASE "cor"
  WHEN 'ardosia' THEN 'neutra'
  WHEN 'azul' THEN 'lilas'
  WHEN 'indigo' THEN 'violeta'
  WHEN 'coral' THEN 'rosa'
  WHEN 'turquesa' THEN 'lima'
  ELSE "cor"
END
WHERE "cor" IN ('ardosia', 'azul', 'indigo', 'coral', 'turquesa');--> statement-breakpoint

-- 3. Conta ja paga guarda o valor pago. Antes nao havia a coluna; o valor que
--    saiu do caixa era o realizado (ou o previsto, se ninguem digitou).
UPDATE "custo_evento"
SET "valor_pago_centavos" = COALESCE("valor_realizado_centavos", "valor_orcado_centavos")
WHERE "status_pagamento" = 'pago' AND "tipo_valor" = 'fixo';
