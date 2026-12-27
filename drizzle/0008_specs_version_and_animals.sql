ALTER TABLE "calculator_selections" DROP CONSTRAINT "calculator_selections_kind";--> statement-breakpoint
ALTER TABLE "user_onboarding" ADD COLUMN "specs_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "calculator_selections" ADD CONSTRAINT "calculator_selections_kind" CHECK ("calculator_selections"."kind" in ('crafting', 'refining', 'animals'));