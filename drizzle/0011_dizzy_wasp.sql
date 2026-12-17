CREATE TABLE "account_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"character" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "account_profiles_character_valid" CHECK ("account_profiles"."character" in ('planeswalker', 'wizard', 'knight', 'goblin', 'elf', 'vampire', 'zombie', 'rogue'))
);
--> statement-breakpoint
ALTER TABLE "players" DROP CONSTRAINT "players_banner_scene_valid";--> statement-breakpoint
ALTER TABLE "players" DROP CONSTRAINT "players_banner_character_valid";--> statement-breakpoint
ALTER TABLE "players" DROP CONSTRAINT "players_showcase_commanders_max";--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "banner_scene" text DEFAULT 'void' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "banner_scene";--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "banner_character";--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "showcase_commander_card_ids";--> statement-breakpoint
ALTER TABLE "pods" ADD CONSTRAINT "pods_banner_scene_valid" CHECK ("pods"."banner_scene" in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city'));