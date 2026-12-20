ALTER TABLE "players" ADD COLUMN "is_creator" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "pods" ADD COLUMN "invite_key_hash" text;--> statement-breakpoint
CREATE UNIQUE INDEX "players_one_creator" ON "players" USING btree ("pod_id") WHERE "players"."is_creator";