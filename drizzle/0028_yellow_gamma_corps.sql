CREATE TABLE "account_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"commander_card_id" text NOT NULL,
	"nickname" text,
	"link" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_decks_commander_nickname_unique" UNIQUE NULLS NOT DISTINCT("user_id","commander_card_id","nickname"),
	CONSTRAINT "account_decks_nickname_length" CHECK ("account_decks"."nickname" is null or char_length("account_decks"."nickname") between 1 and 40),
	CONSTRAINT "account_decks_link_length" CHECK ("account_decks"."link" is null or char_length("account_decks"."link") between 1 and 500),
	CONSTRAINT "account_decks_link_scheme" CHECK ("account_decks"."link" is null or "account_decks"."link" ~* '^https?://')
);
--> statement-breakpoint
CREATE INDEX "account_decks_user_id_idx" ON "account_decks" USING btree ("user_id");