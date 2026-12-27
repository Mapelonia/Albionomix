CREATE TABLE "market_api_state" (
	"server" text PRIMARY KEY NOT NULL,
	"blocked_until" timestamp with time zone,
	"block_reason" text,
	"lease_until" timestamp with time zone,
	"last_request_at" timestamp with time zone,
	"last_success_at" timestamp with time zone,
	"last_error" text,
	"consecutive_failures" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "market_history_fetches" (
	"server" text NOT NULL,
	"item_id" text NOT NULL,
	"city" text NOT NULL,
	"quality" integer NOT NULL,
	"time_scale" integer NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"point_count" integer NOT NULL,
	CONSTRAINT "market_history_fetches_server_item_id_city_quality_time_scale_pk" PRIMARY KEY("server","item_id","city","quality","time_scale")
);
--> statement-breakpoint
CREATE TABLE "market_price_history" (
	"server" text NOT NULL,
	"item_id" text NOT NULL,
	"city" text NOT NULL,
	"quality" integer NOT NULL,
	"time_scale" integer NOT NULL,
	"bucket_at" timestamp with time zone NOT NULL,
	"item_count" bigint NOT NULL,
	"avg_price" bigint NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_price_history_server_item_id_city_quality_time_scale_bucket_at_pk" PRIMARY KEY("server","item_id","city","quality","time_scale","bucket_at")
);
--> statement-breakpoint
CREATE TABLE "market_prices" (
	"server" text NOT NULL,
	"item_id" text NOT NULL,
	"city" text NOT NULL,
	"quality" integer NOT NULL,
	"sell_price_min" bigint,
	"sell_price_min_at" timestamp with time zone,
	"sell_price_max" bigint,
	"sell_price_max_at" timestamp with time zone,
	"buy_price_min" bigint,
	"buy_price_min_at" timestamp with time zone,
	"buy_price_max" bigint,
	"buy_price_max_at" timestamp with time zone,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_prices_server_item_id_city_quality_pk" PRIMARY KEY("server","item_id","city","quality")
);
--> statement-breakpoint
CREATE INDEX "market_prices_server_item_idx" ON "market_prices" USING btree ("server","item_id");--> statement-breakpoint
CREATE INDEX "market_prices_server_fetched_idx" ON "market_prices" USING btree ("server","fetched_at");