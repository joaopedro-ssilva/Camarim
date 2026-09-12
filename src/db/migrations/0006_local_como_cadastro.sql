CREATE TABLE "local" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacao_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"endereco" text,
	"capacidade" integer,
	"observacoes" text,
	"ordem" integer DEFAULT 0 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"criado_por" uuid,
	"atualizado_por" uuid
);
--> statement-breakpoint
ALTER TABLE "evento" ADD COLUMN "local_id" uuid;--> statement-breakpoint
ALTER TABLE "local" ADD CONSTRAINT "local_organizacao_id_organization_id_fk" FOREIGN KEY ("organizacao_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "local" ADD CONSTRAINT "local_criado_por_user_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "local" ADD CONSTRAINT "local_atualizado_por_user_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "local_org_nome_idx" ON "local" USING btree ("organizacao_id","nome");--> statement-breakpoint
ALTER TABLE "evento" ADD CONSTRAINT "evento_local_id_local_id_fk" FOREIGN KEY ("local_id") REFERENCES "public"."local"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

-- ---------------------------------------------------------------------------
-- Migracao de DADO: o texto vira cadastro.
--
-- Este passo o `db:generate` nao tem como inventar: ele compara schemas, nao
-- intencoes. Sem ele, a coluna nova nasceria vazia e a 0007 derrubaria o texto
-- levando junto o local de todos os eventos ja cadastrados.
--
-- Um `local` por nome DISTINTO por organizacao. `trim` porque " Galpao 7 " e
-- "Galpao 7" sao o mesmo lugar digitado com dedo torto, e o indice unico
-- recusaria o segundo de qualquer jeito.
--
-- `criado_por` fica nulo de proposito: ninguem criou estes registros, eles
-- foram inferidos. Atribui-los a um usuario seria inventar autoria.
INSERT INTO "local" ("organizacao_id", "nome", "ordem")
SELECT DISTINCT
  e."organizacao_id",
  trim(e."local"),
  0
FROM "evento" AS e
WHERE e."local" IS NOT NULL
  AND trim(e."local") <> ''
ON CONFLICT DO NOTHING;--> statement-breakpoint

-- Liga cada evento ao local correspondente, dentro da MESMA organizacao.
-- O filtro por organizacao_id nao e decorativo: sem ele, duas produtoras com
-- uma casa de mesmo nome cruzariam dado entre tenants.
UPDATE "evento" AS e
SET "local_id" = l."id"
FROM "local" AS l
WHERE l."organizacao_id" = e."organizacao_id"
  AND l."nome" = trim(e."local")
  AND e."local" IS NOT NULL;
