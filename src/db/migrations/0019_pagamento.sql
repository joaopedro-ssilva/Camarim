CREATE TABLE "pagamento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"custo_evento_id" uuid,
	"custo_recorrente_id" uuid,
	"competencia" date,
	"valor_centavos" bigint NOT NULL,
	"dia" date NOT NULL,
	"forma" text,
	"comprovante_nome" text,
	"quita" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_por" uuid,
	"atualizado_por" uuid
);
--> statement-breakpoint
ALTER TABLE "custo_recorrente" ADD COLUMN "pagar_desde" date DEFAULT date_trunc('month', now() at time zone 'America/Sao_Paulo')::date NOT NULL;--> statement-breakpoint
ALTER TABLE "pagamento" ADD CONSTRAINT "pagamento_organizacao_id_organization_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagamento" ADD CONSTRAINT "pagamento_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pagamento" ADD CONSTRAINT "pagamento_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pagamento_custo_idx" ON "pagamento" USING btree ("organizacao_id","custo_evento_id");--> statement-breakpoint
CREATE INDEX "pagamento_recorrente_idx" ON "pagamento" USING btree ("organizacao_id","custo_recorrente_id","competencia");--> statement-breakpoint
CREATE INDEX "pagamento_org_dia_idx" ON "pagamento" USING btree ("organizacao_id","dia");--> statement-breakpoint
-- ESCRITO À MÃO (DESAFIOS.md 1.28): o gerador cria a tabela vazia, e o que já foi
-- pago mora na linha do custo. Vira um lançamento por custo, com o mesmo valor
-- que a tela já mostrava.
--
-- Conta quitada sem valor gravado é de antes do pagamento parcial (0008): a tela
-- exibe o valor final ou o previsto, e é esse que entra. Custo PERCENTUAL quitado
-- sem valor fica sem lançamento: o devido dele depende da receita, e inventar um
-- número aqui seria pior que não ter. A situação "pago" continua na linha.
--
-- Parcial não tinha data própria: usa o dia da última alteração da linha.
INSERT INTO "pagamento" (
  "organizacao_id", "custo_evento_id", "valor_centavos", "dia", "forma", "comprovante_nome",
  "quita", "criado_por", "atualizado_por", "criado_em", "atualizado_em"
)
SELECT
  c."organizacao_id",
  c."id",
  COALESCE(c."valor_pago_centavos", COALESCE(c."valor_realizado_centavos", c."valor_orcado_centavos")),
  COALESCE(c."data_pagamento", (c."atualizado_em" AT TIME ZONE 'America/Sao_Paulo')::date),
  c."forma_pagamento",
  c."comprovante_nome",
  c."status_pagamento" = 'pago',
  c."atualizado_por",
  c."atualizado_por",
  c."atualizado_em",
  c."atualizado_em"
FROM "custo_evento" c
WHERE c."valor_pago_centavos" > 0
   OR (
     c."valor_pago_centavos" IS NULL
     AND c."status_pagamento" = 'pago'
     AND c."tipo_valor" = 'fixo'
     AND COALESCE(c."valor_realizado_centavos", c."valor_orcado_centavos") > 0
   );--> statement-breakpoint
UPDATE "custo_evento" c
SET "valor_pago_centavos" = p."valor_centavos"
FROM "pagamento" p
WHERE p."custo_evento_id" = c."id" AND c."valor_pago_centavos" IS NULL;--> statement-breakpoint
-- Custo fixo que já existia é cobrado a partir deste mês, ou de quando começa.
UPDATE "custo_recorrente"
SET "pagar_desde" = GREATEST("pagar_desde", date_trunc('month', "vigencia_inicio")::date);