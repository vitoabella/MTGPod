CREATE TABLE "player_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"player_id" uuid NOT NULL,
	"commander_card_id" text NOT NULL,
	"nickname" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_decks_commander_nickname_unique" UNIQUE NULLS NOT DISTINCT("player_id","commander_card_id","nickname"),
	CONSTRAINT "player_decks_nickname_length" CHECK ("player_decks"."nickname" is null or char_length("player_decks"."nickname") between 1 and 40)
);
--> statement-breakpoint
ALTER TABLE "player_decks" ADD CONSTRAINT "player_decks_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_decks_player_id_idx" ON "player_decks" USING btree ("player_id");