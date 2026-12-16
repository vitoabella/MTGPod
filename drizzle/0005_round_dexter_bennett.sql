ALTER TABLE "players" ADD COLUMN "banner_scene" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "banner_character" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "showcase_commander_card_ids" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
UPDATE "players" SET "showcase_commander_card_ids" = ARRAY["pinned_commander_card_id"] WHERE "pinned_commander_card_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "players" DROP COLUMN "pinned_commander_card_id";--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_banner_scene_valid" CHECK ("players"."banner_scene" is null or "players"."banner_scene" in ('void', 'plains', 'island', 'swamp', 'mountain', 'forest', 'city'));--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_banner_character_valid" CHECK ("players"."banner_character" is null or "players"."banner_character" in ('planeswalker', 'wizard', 'knight', 'goblin', 'elf', 'vampire', 'zombie', 'rogue'));--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_showcase_commanders_max" CHECK (cardinality("players"."showcase_commander_card_ids") <= 3);