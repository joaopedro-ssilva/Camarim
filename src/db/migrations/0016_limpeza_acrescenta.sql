-- Limpeza do banco, passo 1 de 2 (docs/MODELAGEM-DO-BANCO.md, 3.2, 3.4 e 3.6).
-- Acrescenta as colunas em pontos-base e COPIA os valores; a 0017 tira as velhas.
-- Dois passos porque migration que move dado é ADD, cópia, DROP (DESAFIOS.md 1.28).
ALTER TABLE "canal_post" ADD COLUMN "taxa_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "custo_evento" ADD COLUMN "percentual_bps" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- numeric(5,2) tem duas casas: × 100 é exato, o round só tira o ".00".
UPDATE "canal_post" SET "taxa_bps" = round("percentual_taxa" * 100)::integer;--> statement-breakpoint
UPDATE "custo_evento" SET "percentual_bps" = round("percentual" * 100)::integer;--> statement-breakpoint
-- Ponte para o deploy: entre esta migration e o código novo no ar, o código ANTIGO
-- ainda escreve nas colunas velhas. O gatilho leva a escrita para as novas. A 0017
-- derruba o gatilho junto com as colunas, depois de o código novo estar publicado.
CREATE OR REPLACE FUNCTION public.ponte_percentual_para_bps() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $fn$
BEGIN
  IF TG_TABLE_NAME = 'custo_evento' THEN
    IF (TG_OP = 'INSERT' AND NEW.percentual_bps = 0 AND NEW.percentual <> 0)
       OR (TG_OP = 'UPDATE' AND NEW.percentual IS DISTINCT FROM OLD.percentual) THEN
      NEW.percentual_bps := round(NEW.percentual * 100)::integer;
    END IF;
  ELSE
    IF (TG_OP = 'INSERT' AND NEW.taxa_bps = 0 AND NEW.percentual_taxa <> 0)
       OR (TG_OP = 'UPDATE' AND NEW.percentual_taxa IS DISTINCT FROM OLD.percentual_taxa) THEN
      NEW.taxa_bps := round(NEW.percentual_taxa * 100)::integer;
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;--> statement-breakpoint
CREATE TRIGGER ponte_bps BEFORE INSERT OR UPDATE ON "custo_evento"
  FOR EACH ROW EXECUTE FUNCTION public.ponte_percentual_para_bps();--> statement-breakpoint
CREATE TRIGGER ponte_bps BEFORE INSERT OR UPDATE ON "canal_post"
  FOR EACH ROW EXECUTE FUNCTION public.ponte_percentual_para_bps();--> statement-breakpoint
-- Convite repetido que já exista ficaria no caminho do índice único: mantém o
-- mais novo de cada (organização, e-mail) e cancela os outros.
UPDATE "invitation" i SET "status" = 'canceled'
WHERE i."status" = 'pending'
  AND EXISTS (
    SELECT 1 FROM "invitation" outro
    WHERE outro."status" = 'pending'
      AND outro."organization_id" = i."organization_id"
      AND lower(outro."email") = lower(i."email")
      AND (outro."created_at", outro."id") > (i."created_at", i."id")
  );--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_pendente_unico" ON "invitation" USING btree ("organization_id","email") WHERE status = 'pending';--> statement-breakpoint
CREATE INDEX "custo_evento_pessoa_idx" ON "custo_evento" USING btree ("pessoa_id");--> statement-breakpoint
CREATE INDEX "receita_evento_canal_idx" ON "receita_evento" USING btree ("canal_id");--> statement-breakpoint
CREATE INDEX "post_planejado_canal_idx" ON "post_planejado" USING btree ("canal_id");
