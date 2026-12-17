CREATE TABLE "account_names" (
	"user_id" text PRIMARY KEY NOT NULL,
	"hashtag" text NOT NULL,
	"account_id_lower" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_names_hashtag_length" CHECK (char_length("account_names"."hashtag") between 1 and 20),
	CONSTRAINT "account_names_hashtag_valid" CHECK ("account_names"."hashtag" ~ '^[A-Za-z0-9_-]+$'),
	CONSTRAINT "account_names_account_id_lower_length" CHECK (char_length("account_names"."account_id_lower") between 1 and 81)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "account_names_account_id_lower_unique" ON "account_names" USING btree ("account_id_lower");