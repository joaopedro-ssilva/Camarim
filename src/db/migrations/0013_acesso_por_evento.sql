CREATE TABLE "acesso_a_evento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"evento_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"papel" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_por" uuid,
	"atualizado_por" uuid,
	CONSTRAINT "acesso_a_evento_papel_valido" CHECK ("acesso_a_evento"."papel" in ('editor', 'leitor'))
);
--> statement-breakpoint
CREATE TABLE "membro_restrito" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_por" uuid,
	"atualizado_por" uuid
);
--> statement-breakpoint
ALTER TABLE "acesso_a_evento" ADD CONSTRAINT "acesso_a_evento_organizacao_id_organization_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acesso_a_evento" ADD CONSTRAINT "acesso_a_evento_evento_id_evento_id_fk" FOREIGN KEY ("evento_id") REFERENCES "public"."evento"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acesso_a_evento" ADD CONSTRAINT "acesso_a_evento_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acesso_a_evento" ADD CONSTRAINT "acesso_a_evento_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "acesso_a_evento" ADD CONSTRAINT "acesso_a_evento_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membro_restrito" ADD CONSTRAINT "membro_restrito_organizacao_id_organization_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membro_restrito" ADD CONSTRAINT "membro_restrito_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membro_restrito" ADD CONSTRAINT "membro_restrito_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membro_restrito" ADD CONSTRAINT "membro_restrito_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "acesso_a_evento_evento_usuario_idx" ON "acesso_a_evento" USING btree ("evento_id","usuario_id");--> statement-breakpoint
CREATE INDEX "acesso_a_evento_org_usuario_idx" ON "acesso_a_evento" USING btree ("organizacao_id","usuario_id","evento_id");--> statement-breakpoint
CREATE UNIQUE INDEX "membro_restrito_org_usuario_idx" ON "membro_restrito" USING btree ("organizacao_id","usuario_id");