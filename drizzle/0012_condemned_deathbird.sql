ALTER TABLE "players" ADD COLUMN "points" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_points_not_negative" CHECK ("players"."points" >= 0);