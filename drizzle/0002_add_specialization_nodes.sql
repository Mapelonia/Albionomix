ALTER TABLE "crafting_specializations" ADD COLUMN "node_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "crafting_specializations" ADD COLUMN "level" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "refining_specializations" ADD COLUMN "node_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "refining_specializations" ADD COLUMN "level" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "crafting_specializations" ADD CONSTRAINT "crafting_specializations_user_node_uq" UNIQUE("user_id","node_id");--> statement-breakpoint
ALTER TABLE "refining_specializations" ADD CONSTRAINT "refining_specializations_user_node_uq" UNIQUE("user_id","node_id");--> statement-breakpoint
ALTER TABLE "crafting_specializations" ADD CONSTRAINT "crafting_specializations_level_range" CHECK ("crafting_specializations"."level" between 0 and 100);--> statement-breakpoint
ALTER TABLE "refining_specializations" ADD CONSTRAINT "refining_specializations_level_range" CHECK ("refining_specializations"."level" between 0 and 100);