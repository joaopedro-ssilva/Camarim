CREATE TABLE "registro_de_alteracao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"usuario_id" uuid,
	"usuario_nome" text,
	"tabela" text NOT NULL,
	"registro_id" uuid,
	"acao" text NOT NULL,
	"rotulo" text,
	"evento_id" uuid,
	"evento_nome" text,
	"antes" jsonb,
	"depois" jsonb,
	"transacao" bigint DEFAULT txid_current() NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "registro_de_alteracao" ADD CONSTRAINT "registro_de_alteracao_organizacao_id_organization_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "registro_de_alteracao_org_em_idx" ON "registro_de_alteracao" USING btree ("organizacao_id","criado_em","id");--> statement-breakpoint
CREATE INDEX "registro_de_alteracao_org_evento_idx" ON "registro_de_alteracao" USING btree ("organizacao_id","evento_id");--> statement-breakpoint
CREATE INDEX "registro_de_alteracao_org_usuario_idx" ON "registro_de_alteracao" USING btree ("organizacao_id","usuario_id");