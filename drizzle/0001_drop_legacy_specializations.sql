-- Legacy rows used invented category keys that do not exist in the game data, so they cannot be
-- mapped to real Destiny Board nodes. They are removed before the columns are replaced.
DELETE FROM "crafting_specializations";--> statement-breakpoint
DELETE FROM "refining_specializations";--> statement-breakpoint
ALTER TABLE "crafting_specializations" DROP CONSTRAINT "crafting_specializations_user_category_uq";--> statement-breakpoint
ALTER TABLE "refining_specializations" DROP CONSTRAINT "refining_specializations_user_category_uq";--> statement-breakpoint
ALTER TABLE "crafting_specializations" DROP CONSTRAINT "crafting_specializations_level_range";--> statement-breakpoint
ALTER TABLE "refining_specializations" DROP CONSTRAINT "refining_specializations_level_range";--> statement-breakpoint
ALTER TABLE "crafting_specializations" DROP COLUMN "category";--> statement-breakpoint
ALTER TABLE "crafting_specializations" DROP COLUMN "mastery";--> statement-breakpoint
ALTER TABLE "crafting_specializations" DROP COLUMN "spec_level";--> statement-breakpoint
ALTER TABLE "refining_specializations" DROP COLUMN "category";--> statement-breakpoint
ALTER TABLE "refining_specializations" DROP COLUMN "mastery";--> statement-breakpoint
ALTER TABLE "refining_specializations" DROP COLUMN "spec_level";