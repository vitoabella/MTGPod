ALTER TABLE "games" ADD COLUMN "idempotency_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "games_pod_idempotency_key_unique" ON "games" USING btree ("pod_id","idempotency_key");