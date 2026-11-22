-- Limpeza do banco, passo 2 de 2. SÃ³ roda DEPOIS de o cÃ³digo que lÃª as colunas em
-- pontos-base estar publicado (a 0016 e a ponte seguraram o intervalo).
DROP TRIGGER IF EXISTS ponte_bps ON "custo_evento";--> statement-breakpoint
DROP TRIGGER IF EXISTS ponte_bps ON "canal_post";--> statement-breakpoint
DROP FUNCTION IF EXISTS public.ponte_percentual_para_bps();--> statement-breakpoint
ALTER TABLE "canal_post" DROP COLUMN "percentual_taxa";--> statement-breakpoint
ALTER TABLE "custo_evento" DROP COLUMN "percentual";--> statement-breakpoint
ALTER TABLE "custo_evento" DROP COLUMN "comprovante_url";--> statement-breakpoint
ALTER TABLE "evento" DROP COLUMN "percentual_imposto";