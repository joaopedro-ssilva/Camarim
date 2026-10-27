ALTER TABLE "perfil_organizacao" ADD COLUMN "usar_orcamento" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_contas_a_pagar" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_divulgacao" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_vendas_externas" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_ponto_de_equilibrio" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_comparativo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_mensal" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "mostrar_pessoa_no_custo" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "perfil_organizacao" ADD COLUMN "onboarding_em" timestamp with time zone;--> statement-breakpoint
-- Passo escrito A MAO, e nao gerado pelo db:generate.
--
-- `onboarding_em` nulo significa "ainda nao respondeu as perguntas iniciais", e
-- e o que faz o convite aparecer. Organizacao que JA existia quando esta coluna
-- nasceu nao esta nesse caso: ela ja esta em uso, com dado dentro. Carimbar a
-- data de criacao diz a verdade -- ela comecou antes de as perguntas existirem
-- -- e evita servir questionario de boas-vindas a quem esta no sistema ha meses.
--
-- Organizacao NOVA continua nascendo com nulo, porque o insert nao passa a
-- coluna. Ver modules/organizacao/service.
UPDATE "perfil_organizacao" SET "onboarding_em" = "criado_em" WHERE "onboarding_em" IS NULL;
