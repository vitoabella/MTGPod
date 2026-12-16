ALTER TABLE "commanders" ADD COLUMN "set_code" text;--> statement-breakpoint
ALTER TABLE "commanders" ADD COLUMN "set_name" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "tagline" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "accent" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "pinned_commander_card_id" text;--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "accent" text DEFAULT 'gold' NOT NULL;--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "pattern" text DEFAULT 'grid' NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_tagline_length" CHECK ("players"."tagline" is null or char_length("players"."tagline") <= 120);--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_accent_valid" CHECK ("players"."accent" is null or "players"."accent" in ('gold', 'white', 'blue', 'black', 'red', 'green'));--> statement-breakpoint
ALTER TABLE "pods" ADD CONSTRAINT "pods_accent_valid" CHECK ("pods"."accent" in ('gold', 'white', 'blue', 'black', 'red', 'green'));--> statement-breakpoint
ALTER TABLE "pods" ADD CONSTRAINT "pods_pattern_valid" CHECK ("pods"."pattern" in ('grid', 'scanlines', 'stars', 'plain'));