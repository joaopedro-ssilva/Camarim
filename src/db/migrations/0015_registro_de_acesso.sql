CREATE TABLE "registro_de_acesso" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"email" text NOT NULL,
	"ip" text,
	"navegador" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "registro_de_acesso_em_idx" ON "registro_de_acesso" USING btree ("criado_em");--> statement-breakpoint
CREATE INDEX "registro_de_acesso_usuario_idx" ON "registro_de_acesso" USING btree ("usuario_id","criado_em");