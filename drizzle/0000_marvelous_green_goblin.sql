CREATE TABLE "accounts" (
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"provider" text NOT NULL,
	"provider_account_id" text NOT NULL,
	"refresh_token" text,
	"access_token" text,
	"expires_at" integer,
	"token_type" text,
	"scope" text,
	"id_token" text,
	"session_state" text,
	CONSTRAINT "accounts_provider_provider_account_id_pk" PRIMARY KEY("provider","provider_account_id")
);
--> statement-breakpoint
CREATE TABLE "crafting_specializations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category" text NOT NULL,
	"mastery" integer DEFAULT 0 NOT NULL,
	"spec_level" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "crafting_specializations_user_category_uq" UNIQUE("user_id","category"),
	CONSTRAINT "crafting_specializations_level_range" CHECK ("crafting_specializations"."mastery" between 0 and 100 and "crafting_specializations"."spec_level" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "market_price_overrides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"city" text NOT NULL,
	"price" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "market_price_overrides_user_item_city_uq" UNIQUE("user_id","item_id","city"),
	CONSTRAINT "market_price_overrides_price_positive" CHECK ("market_price_overrides"."price" > 0)
);
--> statement-breakpoint
CREATE TABLE "refining_specializations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category" text NOT NULL,
	"mastery" integer DEFAULT 0 NOT NULL,
	"spec_level" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "refining_specializations_user_category_uq" UNIQUE("user_id","category"),
	CONSTRAINT "refining_specializations_level_range" CHECK ("refining_specializations"."mastery" between 0 and 100 and "refining_specializations"."spec_level" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"session_token" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"character_name" text,
	"server" text DEFAULT 'europe' NOT NULL,
	"crafting_city" text DEFAULT 'Martlock' NOT NULL,
	"refining_city" text DEFAULT 'Fort Sterling' NOT NULL,
	"focus_points" integer DEFAULT 10000 NOT NULL,
	"is_premium" boolean DEFAULT true NOT NULL,
	"sales_tax_percent" numeric(5, 2) DEFAULT 4 NOT NULL,
	"setup_fee_percent" numeric(5, 2) DEFAULT 2.5 NOT NULL,
	"crafting_station_fee" integer DEFAULT 0 NOT NULL,
	"refining_station_fee" integer DEFAULT 0 NOT NULL,
	"prioritize_focus" boolean DEFAULT true NOT NULL,
	"compact_tables" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_preferences_focus_range" CHECK ("user_preferences"."focus_points" between 0 and 30000),
	CONSTRAINT "user_preferences_tax_range" CHECK ("user_preferences"."sales_tax_percent" between 0 and 30),
	CONSTRAINT "user_preferences_setup_range" CHECK ("user_preferences"."setup_fee_percent" between 0 and 30),
	CONSTRAINT "user_preferences_fees_range" CHECK ("user_preferences"."crafting_station_fee" >= 0 and "user_preferences"."refining_station_fee" >= 0)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text,
	"email" text NOT NULL,
	"email_verified" timestamp with time zone,
	"image" text,
	"password_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "crafting_specializations" ADD CONSTRAINT "crafting_specializations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "market_price_overrides" ADD CONSTRAINT "market_price_overrides_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refining_specializations" ADD CONSTRAINT "refining_specializations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_id_index" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_id_index" ON "sessions" USING btree ("user_id");