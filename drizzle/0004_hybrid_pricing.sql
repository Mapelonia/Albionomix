ALTER TABLE "market_price_overrides" DROP CONSTRAINT "market_price_overrides_user_item_city_uq";--> statement-breakpoint
-- Existing overrides had no server, quality or price type. They are kept: the server is taken from
-- the owner's saved account server (Europe if none), quality becomes Normal and the type "sell".
ALTER TABLE "market_price_overrides" ADD COLUMN "server" text;--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD COLUMN "quality" integer;--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD COLUMN "price_type" text;--> statement-breakpoint
UPDATE "market_price_overrides" AS o SET
  "server" = COALESCE((SELECT p."server" FROM "user_preferences" AS p WHERE p."user_id" = o."user_id"), 'europe'),
  "quality" = 1,
  "price_type" = 'sell';--> statement-breakpoint
ALTER TABLE "market_price_overrides" ALTER COLUMN "server" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "market_price_overrides" ALTER COLUMN "quality" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "market_price_overrides" ALTER COLUMN "price_type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD COLUMN "pricing_mode" text DEFAULT 'hybrid' NOT NULL;--> statement-breakpoint
CREATE INDEX "market_price_overrides_user_server_idx" ON "market_price_overrides" USING btree ("user_id","server");--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD CONSTRAINT "market_price_overrides_identity_uq" UNIQUE("user_id","server","item_id","city","quality","price_type");--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD CONSTRAINT "market_price_overrides_quality_range" CHECK ("market_price_overrides"."quality" between 1 and 5);--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD CONSTRAINT "market_price_overrides_type" CHECK ("market_price_overrides"."price_type" in ('sell', 'buy'));--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD CONSTRAINT "market_price_overrides_server" CHECK ("market_price_overrides"."server" in ('americas', 'asia', 'europe'));--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_pricing_mode" CHECK ("user_preferences"."pricing_mode" in ('automatic', 'manual', 'hybrid'));
