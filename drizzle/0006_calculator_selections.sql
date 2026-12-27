CREATE TABLE "calculator_selections" (
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"params" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "calculator_selections_user_id_kind_pk" PRIMARY KEY("user_id","kind"),
	CONSTRAINT "calculator_selections_kind" CHECK ("calculator_selections"."kind" in ('crafting', 'refining'))
);
--> statement-breakpoint
ALTER TABLE "calculator_selections" ADD CONSTRAINT "calculator_selections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;