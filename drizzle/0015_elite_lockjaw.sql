CREATE TABLE "account_cards" (
	"user_id" text PRIMARY KEY NOT NULL,
	"body" text NOT NULL,
	"hair" text NOT NULL,
	"skin" text NOT NULL,
	"art" text NOT NULL,
	"colors" text NOT NULL,
	"flavor" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_cards_body_valid" CHECK ("account_cards"."body" in ('slim', 'sturdy', 'broad', 'short')),
	CONSTRAINT "account_cards_hair_valid" CHECK ("account_cards"."hair" in ('short', 'long', 'spiky', 'bald', 'bun', 'curly')),
	CONSTRAINT "account_cards_skin_valid" CHECK ("account_cards"."skin" in ('pale', 'light', 'tan', 'brown', 'green', 'sage', 'blue', 'violet', 'ember', 'stone')),
	CONSTRAINT "account_cards_art_valid" CHECK ("account_cards"."art" in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city')),
	CONSTRAINT "account_cards_colors_valid" CHECK ("account_cards"."colors" ~ '^[WUBRG]{0,5}$'),
	CONSTRAINT "account_cards_flavor_length" CHECK ("account_cards"."flavor" is null or char_length("account_cards"."flavor") <= 120)
);
